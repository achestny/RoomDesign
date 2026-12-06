/* ============================================================
   RoomDesign – יצירת הדמיה בעזרת AI
   המודל: Pollinations.ai (FLUX), שנקרא ישירות מהדפדפן.
   בלי מפתח: השירות החינמי, תמונה אחת בכל 45 שניות לכל כתובת IP, ולכן יש תור.
   עם מפתח אישי (לא חובה): gen.pollinations.ai, בלי המתנה. המפתח נשמר רק בדפדפן הזה.
   ============================================================ */
(function () {
  'use strict';
  const KEY_LS = 'rd.aiKey';
  const FREE_GAP = 46000;          // מרווח בין בקשות בשירות החינמי
  const MAX_ATTEMPTS = 6;          // אחרי זה הסטטוס הופך ל"נכשל"
  const W = 1024, H = 768;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const emit = id => window.dispatchEvent(new CustomEvent('rd:progress', { detail: id }));

  const AI = {
    queue: [],
    busy: false,
    nextFreeAt: 0,
    progress: {},                  // design_id -> { phase, until, attempt }

    get key() { try { return localStorage.getItem(KEY_LS) || ''; } catch (e) { return ''; } },
    setKey(k) { try { k ? localStorage.setItem(KEY_LS, k.trim()) : localStorage.removeItem(KEY_LS); } catch (e) {} },

    position(id) { const i = this.queue.indexOf(id); return i < 0 ? 0 : i + 1; },

    /* טקסט התקדמות קצר לתצוגה */
    label(id) {
      const p = this.progress[id];
      if (!p) return this.queue.includes(id) ? `ממתינה בתור (מקום ${this.position(id) + (this.busy ? 1 : 0)})` : 'מתחילה…';
      if (p.phase === 'wait') {
        const s = Math.max(0, Math.ceil((p.until - Date.now()) / 1000));
        return p.reason === 'busy' ? `השרת עמוס, מנסה שוב בעוד ${s} שניות` : `ממתינה לתור בשרת ה-AI · ${s} שניות`;
      }
      if (p.phase === 'gen') return p.attempt > 1 ? `ה-AI מעצב את החדר… (ניסיון ${p.attempt})` : 'ה-AI מעצב את החדר…';
      if (p.phase === 'save') return 'שומרת את התמונה…';
      return '';
    },

    enqueue(id) {
      if (!this.queue.includes(id) && this.current !== id) this.queue.push(id);
      emit(id); this.pump();
    },

    /* בטעינת הדף: הדמיות שנשארו "בתהליך" חוזרות לתור */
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
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const d = DB.design(id);
        if (!d || d.status !== RD.STATUS.PENDING) return;       // נמחקה או טופלה בינתיים
        const wait = this.key ? 0 : this.nextFreeAt - Date.now();
        if (wait > 0) {
          this.progress[id] = { phase: 'wait', until: Date.now() + wait, reason: this.lastReason || 'gap' };
          emit(id); await sleep(wait);
          if (!DB.design(id)) return;
        }
        this.progress[id] = { phase: 'gen', attempt }; emit(id);
        try {
          const seed = (d.design_id * 7919 + attempt * 104729) % 1000000;
          const image = await this.generate(d.final_prompt, seed);
          this.progress[id] = { phase: 'save' }; emit(id);
          if (!DB.design(id)) return;
          DB.updateDesign(id, { status: RD.STATUS.READY, image });
          this.lastReason = 'gap';
          if (!this.key) this.nextFreeAt = Date.now() + FREE_GAP;
          return;
        } catch (e) {
          console.warn('generation attempt failed', attempt, e);
          this.lastReason = e.reason || 'busy';
          if (!e.retry) break;
          this.nextFreeAt = Date.now() + (e.wait || FREE_GAP);
          if (this.key) await sleep(e.wait || 8000);
        }
      }
      if (DB.design(id)) DB.updateDesign(id, { status: RD.STATUS.FAILED });
    },

    url(prompt, seed) {
      const q = `width=${W}&height=${H}&seed=${seed}&nologo=true&model=flux`;
      return this.key
        ? `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?${q}`
        : `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${q}`;
    },

    /* מחזירה את התמונה כ-data URL (כדי שתישמר ברשומה), או את הכתובת אם הדפדפן לא מאפשר לקרוא אותה */
    async generate(prompt, seed) {
      const url = this.url(prompt, seed);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 150000);
      let res;
      try {
        res = await fetch(url, { headers: this.key ? { Authorization: 'Bearer ' + this.key } : {}, signal: ctrl.signal, cache: 'no-store' });
      } catch (err) {
        clearTimeout(timer);
        if (err.name === 'AbortError') throw { retry: true, wait: 5000, reason: 'busy' };
        // ייתכן שהשרת לא מאפשר קריאה מדף אחר (CORS) – מנסים לטעון כתמונה רגילה
        if (!this.key && await loadImg(url)) return url;
        throw { retry: true, wait: 20000, reason: 'busy' };
      }
      clearTimeout(timer);
      if (res.status === 401 || res.status === 403) throw { retry: false, reason: 'auth' };
      if (res.status === 402 || res.status === 429) throw { retry: true, wait: FREE_GAP, reason: 'gap' };
      if (res.status >= 500) throw { retry: true, wait: 15000, reason: 'busy' };
      if (!res.ok) throw { retry: true, wait: 15000, reason: 'busy' };
      const type = res.headers.get('content-type') || '';
      if (!type.startsWith('image/')) throw { retry: true, wait: 20000, reason: 'busy' };
      const blob = await res.blob();
      return await toJpeg(blob, 1200, 0.86);
    }
  };

  function loadImg(src) {
    return new Promise(resolve => {
      const im = new Image(); const t = setTimeout(() => resolve(false), 150000);
      im.onload = () => { clearTimeout(t); resolve(im.naturalWidth > 200); };
      im.onerror = () => { clearTimeout(t); resolve(false); };
      im.src = src;
    });
  }

  /* הקטנה ודחיסה של תמונה (משמש גם להעלאת חדר) */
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
