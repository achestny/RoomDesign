/* ============================================================
   RoomDesign – AI image generation, called straight from the browser. Two modes:

   1. Gemini (Nano Banana) – "edit" mode, used when a Gemini API key is saved.
      The uploaded room photo is sent with the prompt, and the model edits that photo:
      same room, same walls and windows, new design. The key stays in this browser only.

   2. Free tier (Pollinations.ai, FLUX) – "text" mode, used when there is no key.
      The model gets the prompt only and never sees the photo. About 1 image per 45 s per IP;
      the server says how long to wait (Retry-After) and we follow it.
   ============================================================ */
(function () {
  'use strict';
  const KEY_LS = 'rd.geminiKey';
  const GEMINI_MODEL = 'gemini-3.1-flash-lite-image';      // Nano Banana 2 Lite
  const GEMINI_URL = `https://generativelanguage.googleapis.com/v1/models/${GEMINI_MODEL}:generateContent`;
  const BUDGET = 12 * 60 * 1000;   // keep trying for up to 12 minutes, then status = Failed
  const W = 1024, H = 768;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const emit = id => window.dispatchEvent(new CustomEvent('rd:progress', { detail: id }));

  const AI = {
    queue: [],
    busy: false,
    current: null,
    nextAt: 0,
    progress: {},                   // design_id -> { phase, until, attempt, reason }
    lastError: '',
    model: GEMINI_MODEL,

    get key() { try { return localStorage.getItem(KEY_LS) || ''; } catch (e) { return ''; } },
    setKey(k) { try { k ? localStorage.setItem(KEY_LS, k.trim()) : localStorage.removeItem(KEY_LS); } catch (e) {} },
    get mode() { return this.key ? 'edit' : 'text'; },

    label(id) {
      const p = this.progress[id];
      if (!p) {
        const i = this.queue.indexOf(id);
        return i < 0 ? 'Starting…' : i === 0 ? 'Queued · up next' : `Queued · ${i + 1} designs ahead`;
      }
      if (p.phase === 'wait') {
        const s = Math.max(0, Math.ceil((p.until - Date.now()) / 1000));
        return p.reason === 'busy' ? `AI server is busy · retrying in ${s}s` : `Waiting for the AI quota · ${s}s`;
      }
      if (p.phase === 'gen') return p.edit ? 'Gemini is redesigning your photo…' : 'The AI is designing your room…';
      if (p.phase === 'save') return 'Saving the image…';
      return '';
    },

    enqueue(id) {
      if (!this.queue.includes(id) && this.current !== id) this.queue.push(id);
      emit(id); this.pump();
    },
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
      this.lastError = '';
      while (Date.now() - started < BUDGET) {
        const d = DB.design(id);
        if (!d || d.status !== RD.STATUS.PENDING) return;
        const room = DB.room(d.room_id);
        // the prompt was written for one mode; an "edit" prompt needs the photo, so it needs Gemini
        const edit = d.final_prompt.startsWith('Redesign the');
        if (edit && !this.key) { this.lastError = 'This design was made for Gemini. Add a Gemini API key in AI settings.'; break; }
        const wait = this.nextAt - Date.now();
        if (wait > 0) {
          this.progress[id] = { phase: 'wait', until: this.nextAt, reason }; emit(id);
          await sleep(wait);
          if (!DB.design(id)) return;
        }
        attempt++;
        this.progress[id] = { phase: 'gen', attempt, edit }; emit(id);
        try {
          const image = edit
            ? await this.gemini(d.final_prompt, room.image)
            : await this.pollinations(d.final_prompt, (d.design_id * 7919 + attempt * 104729) % 1000000, await frameOf(room.image));
          this.progress[id] = { phase: 'save' }; emit(id);
          if (!DB.design(id)) return;
          DB.updateDesign(id, { status: RD.STATUS.READY, image });
          if (!edit) this.nextAt = Date.now() + 46000;
          return;
        } catch (e) {
          console.warn('attempt', attempt, e);
          this.lastError = e.msg || '';
          if (!e.retry) break;
          reason = e.reason || 'busy';
          this.nextAt = Date.now() + e.wait;
        }
      }
      if (DB.design(id)) {
        DB.updateDesign(id, { status: RD.STATUS.FAILED });
        if (this.lastError) window.dispatchEvent(new CustomEvent('rd:ai-error', { detail: this.lastError }));
      }
    },

    /* ---------- Gemini: edit the uploaded photo ---------- */
    async gemini(prompt, photo) {
      const [head, b64] = photo.split(',');
      const mime = (head.match(/data:(.*?);/) || [])[1] || 'image/jpeg';
      const ratio = await ratioOf(photo);
      const parts = [{ text: prompt }, { inline_data: { mime_type: mime, data: b64 } }];
      // the docs name the image options "responseFormat.image"; older API versions used "imageConfig"
      const bodies = [
        { contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], responseFormat: { image: { aspectRatio: ratio, imageSize: '1K' } } } },
        { contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: ratio } } },
        { contents: [{ parts }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }
      ];
      let res, json;
      for (const body of bodies) {
        try {
          res = await fetch(GEMINI_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.key }, body: JSON.stringify(body) });
        } catch (err) { throw { retry: true, wait: 10000, reason: 'busy', msg: "Couldn't reach Gemini." }; }
        json = await res.json().catch(() => ({}));
        const m = (json.error && json.error.message) || '';
        if (res.status === 400 && /Unknown name|Invalid JSON payload|responseFormat|imageConfig/i.test(m)) continue;   // try the next shape
        break;
      }
      const msg = (json.error && json.error.message) || '';
      if (res.status === 429) {
        if (/limit: 0|free tier|billing/i.test(msg)) throw { retry: false, msg: 'Gemini image models need billing enabled on the API key (no free quota for this model).' };
        const s = Number((msg.match(/retry in ([\d.]+)s/i) || [])[1]) || 20;
        throw { retry: true, wait: s * 1000 + 1000, reason: 'gap', msg: 'Gemini rate limit.' };
      }
      if (res.status === 400 && /API key/i.test(msg)) throw { retry: false, msg: 'The Gemini API key is not valid.' };
      if (res.status === 401 || res.status === 403) throw { retry: false, msg: 'Gemini refused the key: ' + (msg || res.status) };
      if (res.status >= 500) throw { retry: true, wait: 10000, reason: 'busy', msg: 'Gemini is busy.' };
      if (!res.ok) throw { retry: false, msg: 'Gemini error: ' + (msg || res.status) };
      const cand = (json.candidates || [])[0];
      const part = ((cand && cand.content && cand.content.parts) || []).filter(p => !p.thought).find(p => (p.inlineData || p.inline_data));
      if (!part) {
        const why = cand && cand.finishReason ? ` (${cand.finishReason})` : '';
        throw { retry: true, wait: 3000, reason: 'busy', msg: 'Gemini returned no image' + why + '.' };
      }
      const img = part.inlineData || part.inline_data;
      const src = `data:${img.mimeType || img.mime_type || 'image/png'};base64,${img.data}`;
      return await toJpeg(await (await fetch(src)).blob(), 1400, 0.88);
    },

    /* ---------- free tier: text-to-image ---------- */
    async pollinations(prompt, seed, size) {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${size.w}&height=${size.h}&seed=${seed}&nologo=true&model=flux`;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 150000);
      let res;
      try { res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' }); }
      catch (err) { clearTimeout(timer); throw { retry: true, wait: 15000, reason: 'busy' }; }
      clearTimeout(timer);
      const after = s => (Number(res.headers.get('retry-after')) || s) * 1000 + 1200;
      if (res.status === 402 || res.status === 429) throw { retry: true, wait: after(45), reason: 'gap' };
      if (!res.ok) throw { retry: true, wait: after(15), reason: 'busy' };
      if (!(res.headers.get('content-type') || '').startsWith('image/')) throw { retry: true, wait: 15000, reason: 'busy' };
      return await toJpeg(await res.blob(), 1200, 0.86);
    }
  };

  function dims(src) {
    return new Promise(resolve => {
      const im = new Image();
      im.onload = () => resolve({ w: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => resolve({ w: W, h: H });
      im.src = src;
    });
  }
  /* closest aspect ratio that Nano Banana 2 Lite supports */
  async function ratioOf(src) {
    const { w, h } = await dims(src), r = w / h;
    const opts = ['1:1', '3:2', '2:3', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
    const val = o => { const [a, b] = o.split(':').map(Number); return a / b; };
    return opts.reduce((best, o) => Math.abs(val(o) - r) < Math.abs(val(best) - r) ? o : best, '4:3');
  }
  /* the free-tier image keeps the photo's orientation and aspect ratio */
  async function frameOf(src) {
    const { w: nw, h: nh } = await dims(src), r = nw / nh || W / H, long = 1024;
    const w = r >= 1 ? long : Math.round(long * r), h = r >= 1 ? Math.round(long / r) : long;
    return { w: Math.round(w / 8) * 8, h: Math.round(h / 8) * 8 };
  }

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
