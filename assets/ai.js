/* ============================================================
   RoomDesign – AI image generation
   Model: FLUX via Pollinations.ai, called straight from the browser.
   Without a key: the free tier – 1 image per ~45 s per IP, and it is sometimes
   at capacity. The server says how long to wait (Retry-After) and we follow it.
   With a personal key (optional): gen.pollinations.ai, no waiting. Stored in this browser only.
   ============================================================ */
(function () {
  'use strict';
  const KEY_LS = 'rd.aiKey';
  const BUDGET = 12 * 60 * 1000;   // keep trying for up to 12 minutes, then status = Failed
  const W = 1024, H = 768;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const emit = id => window.dispatchEvent(new CustomEvent('rd:progress', { detail: id }));

  const AI = {
    queue: [],
    busy: false,
    current: null,
    nextAt: 0,                      // earliest time the free tier will accept the next request
    progress: {},                   // design_id -> { phase, until, attempt, reason }

    get key() { try { return localStorage.getItem(KEY_LS) || ''; } catch (e) { return ''; } },
    setKey(k) { try { k ? localStorage.setItem(KEY_LS, k.trim()) : localStorage.removeItem(KEY_LS); } catch (e) {} },

    /* short progress text for the UI */
    label(id) {
      const p = this.progress[id];
      if (!p) {
        const i = this.queue.indexOf(id);
        return i < 0 ? 'Starting…' : i === 0 ? 'Queued · up next' : `Queued · ${i + 1} designs ahead`;
      }
      if (p.phase === 'wait') {
        const s = Math.max(0, Math.ceil((p.until - Date.now()) / 1000));
        return p.reason === 'busy' ? `AI server is busy · retrying in ${s}s` : `Waiting for the free AI tier · ${s}s`;
      }
      if (p.phase === 'gen') return 'The AI is designing your room…';
      if (p.phase === 'save') return 'Saving the image…';
      return '';
    },

    enqueue(id) {
      if (!this.queue.includes(id) && this.current !== id) this.queue.push(id);
      emit(id); this.pump();
    },

    /* on page load, designs still "In progress" go back into the queue */
    resume() {
      DB.all('designs').filter(d => d.status === RD.STATUS.PENDING)
        .sort((a, b) => a.design_id - b.design_id).forEach(d => this.enqueue(d.design_id));
    },

    async pump() {
      if (this.busy) return;
      this.busy = true;
      while (this.queue.length) {
        const id = this.queue.shift();
        this.current = id;
        try { await this.run(id); } catch (e) { console.error(e); }
        this.current = null;
        delete this.progress[id];
        emit(id);
      }
      this.busy = false;
    },

    async run(id) {
      const started = Date.now();
      let attempt = 0, reason = 'gap';
      while (Date.now() - started < BUDGET) {
        const d = DB.design(id);
        if (!d || d.status !== RD.STATUS.PENDING) return;           // deleted or handled meanwhile
        const wait = this.nextAt - Date.now();
        if (wait > 0) {
          this.progress[id] = { phase: 'wait', until: this.nextAt, reason }; emit(id);
          await sleep(wait);
          if (!DB.design(id)) return;
        }
        attempt++;
        this.progress[id] = { phase: 'gen', attempt }; emit(id);
        try {
          const seed = (d.design_id * 7919 + attempt * 104729) % 1000000;
          const room = DB.room(d.room_id);
          const size = room ? await frameOf(room.image) : { w: W, h: H };
          const image = await this.generate(d.final_prompt, seed, size);
          this.progress[id] = { phase: 'save' }; emit(id);
          if (!DB.design(id)) return;
          DB.updateDesign(id, { status: RD.STATUS.READY, image });
          if (!this.key) this.nextAt = Date.now() + 46000;           // free tier: one image per ~45 s
          return;
        } catch (e) {
          console.warn('attempt', attempt, e);
          if (!e.retry) break;
          reason = e.reason || 'busy';
          this.nextAt = Date.now() + e.wait;
        }
      }
      if (DB.design(id)) DB.updateDesign(id, { status: RD.STATUS.FAILED });
    },

    url(prompt, seed, size = { w: W, h: H }) {
      const q = `width=${size.w}&height=${size.h}&seed=${seed}&nologo=true&model=flux`;
      return this.key
        ? `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?${q}`
        : `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${q}`;
    },

    /* returns the image as a data URL (so it is stored with the record) */
    async generate(prompt, seed, size) {
      const url = this.url(prompt, seed, size);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 150000);
      let res;
      try {
        res = await fetch(url, { headers: this.key ? { Authorization: 'Bearer ' + this.key } : {}, signal: ctrl.signal, cache: 'no-store' });
      } catch (err) {
        clearTimeout(timer);
        throw { retry: true, wait: 15000, reason: 'busy' };
      }
      clearTimeout(timer);
      const after = s => (Number(res.headers.get('retry-after')) || s) * 1000 + 1200;
      if (res.status === 401 || res.status === 403) throw { retry: false, reason: 'auth' };
      if (res.status === 402 || res.status === 429) throw { retry: true, wait: after(45), reason: 'gap' };
      if (!res.ok) throw { retry: true, wait: after(15), reason: 'busy' };
      const type = res.headers.get('content-type') || '';
      if (!type.startsWith('image/')) throw { retry: true, wait: 15000, reason: 'busy' };
      return await toJpeg(await res.blob(), 1200, 0.86);
    }
  };

  /* the generated image uses the same orientation and aspect ratio as the original photo */
  function frameOf(src) {
    return new Promise(resolve => {
      const im = new Image();
      im.onload = () => {
        const r = im.naturalWidth / im.naturalHeight || W / H, long = 1024;
        const w = r >= 1 ? long : Math.round(long * r), h = r >= 1 ? Math.round(long / r) : long;
        resolve({ w: Math.round(w / 8) * 8, h: Math.round(h / 8) * 8 });
      };
      im.onerror = () => resolve({ w: W, h: H });
      im.src = src;
    });
  }

  /* resize + compress an image (also used for room uploads) */
  async function toJpeg(blob, max, quality) {
    const url = URL.createObjectURL(blob);
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality);
    } finally { URL.revokeObjectURL(url); }
  }

  AI.toJpeg = toJpeg;
  window.AI = AI;
})();
