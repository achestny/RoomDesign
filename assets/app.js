/* ============================================================
   RoomDesign – האפליקציה
   מסכים: כניסה/הרשמה, החדרים שלי, חדר, הדמיה, גלריה ציבורית, מועדפים, סגנונות
   ============================================================ */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const view = () => $('#view');
  const S = RD.STATUS;
  let route = { name: '', id: null };
  let galleryFilter = 0;
  let pickedStyle = null;

  /* ---------- ניתוב ---------- */
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [name, id] = h.split('/');
    return { name: name || 'rooms', id: id ? Number(id) : null };
  }
  function render() {
    route = parse();
    const u = Session.user();
    if (!u) { renderTopbar(''); document.body.classList.add('is-auth'); view().innerHTML = authView(); bindAuth(); return; }
    document.body.classList.remove('is-auth');
    const map = { rooms: roomsView, room: roomView, design: designView, gallery: galleryView, favorites: favoritesView, styles: stylesView };
    const fn = map[route.name] || roomsView;
    const active = { room: 'rooms', design: '' }[route.name] ?? route.name;
    renderTopbar(active === 'design' ? '' : active);
    view().innerHTML = fn(u);
    document.title = (TITLES[route.name] || 'RoomDesign') + ' · RoomDesign';
  }
  const TITLES = { rooms: 'החדרים שלי', room: 'חדר', design: 'הדמיה', gallery: 'גלריה ציבורית', favorites: 'מועדפים', styles: 'סגנונות' };
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

  /* עדכון חי: כשהנתונים משתנים מציירים מחדש, וכשיש התקדמות רק את שורות הסטטוס */
  let rT;
  window.addEventListener('rd:change', () => { clearTimeout(rT); rT = setTimeout(() => { const y = scrollY; render(); scrollTo(0, y); }, 30); });
  window.addEventListener('rd:progress', () => refreshProgress());
  setInterval(refreshProgress, 1000);
  function refreshProgress() {
    document.querySelectorAll('[data-progress]').forEach(el => {
      const t = AI.label(Number(el.dataset.progress)); if (el.textContent !== t) el.textContent = t;
    });
  }
  window.addEventListener('rd:save-error', () => toast('אין מספיק מקום לשמירה בדפדפן. כדאי למחוק חדרים ישנים.', 'err'));

  /* ---------- רכיבים ---------- */
  const roomType = r => esc(r.room_type);
  const firstName = u => esc((u.full_name || '').split(' ')[0]);

  function statusPill(d) {
    const cls = { [S.PENDING]: 'pending', [S.READY]: 'ready', [S.FAILED]: 'failed' }[d.status];
    return `<span class="pill ${cls}"><i></i>${esc(d.status)}</span>`;
  }

  function designMedia(d, { large } = {}) {
    const room = DB.room(d.room_id);
    if (d.status === S.READY) return `<img src="${esc(d.image)}" alt="הדמיה בסגנון ${esc(DB.style(d.style_id).name)}" loading="lazy" onerror="this.closest('.media').classList.add('broken')">`;
    if (d.status === S.PENDING) return `<div class="gen${large ? ' lg' : ''}">
        ${room ? `<img class="gen-bg" src="${esc(room.image)}" alt="">` : ''}
        <div class="gen-veil"></div><div class="gen-sweep"></div>
        <div class="gen-center"><span class="orb">${ICON('spark', large ? 26 : 20)}</span>
          <span class="gen-t">יוצרת הדמיה</span><span class="gen-s" data-progress="${d.design_id}">${esc(AI.label(d.design_id))}</span></div></div>`;
    return `<div class="fail${large ? ' lg' : ''}">${room ? `<img class="gen-bg" src="${esc(room.image)}" alt="">` : ''}<div class="fail-in">${ICON('alert', large ? 26 : 20)}
      <span>היצירה נכשלה</span>${canEdit(d) ? `<button class="btn sm" type="button" data-action="retry" data-id="${d.design_id}">${ICON('refresh', 15)} ניסיון חוזר</button>` : ''}</div></div>`;
  }
  const canEdit = d => { const o = DB.ownerOf(d); return o && o.user_id === Session.id; };

  function favBtn(d, withCount) {
    if (d.status !== S.READY) return '';
    const on = DB.isFav(Session.id, d.design_id), n = DB.favCount(d.design_id);
    return `<button class="fav${on ? ' on' : ''}" type="button" data-action="fav" data-id="${d.design_id}" aria-pressed="${on}"
      title="${on ? 'הסרה מהמועדפים' : 'שמירה במועדפים'}" aria-label="${on ? 'הסרה מהמועדפים' : 'שמירה במועדפים'}">${ICON('heart', 18)}${withCount && n ? `<b>${n}</b>` : ''}</button>`;
  }

  function designCard(d, { showOwner } = {}) {
    const st = DB.style(d.style_id), room = DB.room(d.room_id), owner = DB.ownerOf(d);
    return `<article class="d-card">
      <a class="media" href="#/design/${d.design_id}" aria-label="הדמיה ${d.design_id}">${designMedia(d)}</a>
      ${statusPill(d)}${favBtn(d, true)}
      <div class="d-body"><div><b>${esc(st.name)}</b><span class="dot-sep"></span><span>${room ? roomType(room) : ''}</span></div>
        <small>${showOwner && owner ? `מאת ${esc(owner.full_name)} · ` : ''}${fmtDate(d.created_at)}</small></div></article>`;
  }

  function empty(icon, title, text, action) {
    return `<div class="empty"><span class="empty-ic">${ICON(icon, 26)}</span><h3>${title}</h3><p>${text}</p>${action || ''}</div>`;
  }
  const pageHead = (eyebrow, title, text, actions) => `<header class="page-head"><div>
      ${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1>${text ? `<p class="lead">${text}</p>` : ''}</div>
      ${actions ? `<div class="ph-actions">${actions}</div>` : ''}</header>`;

  /* ============================================================
     כניסה והרשמה
     ============================================================ */
  let authMode = 'login';
  function authView() {
    const reg = authMode === 'register';
    return `<section class="auth">
      <div class="auth-art"><img src="${RD.IMAGES.auth.src}" alt="">
        <div class="auth-quote"><span class="eyebrow light">עיצוב פנים · AI</span>
          <h2>החדר שלכם,<br>בכל סגנון שתבחרו</h2>
          <p>מעלים תמונה של החדר, בוחרים סגנון, וה-AI מציג איך החדר יכול להיראות.</p></div></div>
      <div class="auth-panel"><div class="auth-card">
        <div class="auth-brand"><span dir="ltr">Room<em>Design</em></span></div>
        <div class="seg" role="tablist">
          <button type="button" role="tab" class="${reg ? '' : 'on'}" aria-selected="${!reg}" data-mode="login">כניסה</button>
          <button type="button" role="tab" class="${reg ? 'on' : ''}" aria-selected="${reg}" data-mode="register">הרשמה</button></div>
        <h1 class="auth-title">${reg ? 'יצירת חשבון' : 'ברוכים השבים'}</h1>
        <p class="muted auth-sub">${reg ? 'כמה פרטים, ואפשר להעלות את החדר הראשון.' : 'התחברו כדי לראות את החדרים וההדמיות שלכם.'}</p>
        <form id="authForm" novalidate>
          ${reg ? `<label class="fld"><span>שם מלא</span><input name="full_name" autocomplete="name" required minlength="2"></label>` : ''}
          <label class="fld"><span>אימייל</span><input name="email" type="email" dir="ltr" autocomplete="email" required></label>
          <label class="fld"><span>סיסמה</span><input name="password" type="password" dir="ltr" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="6">
            ${reg ? '<small>לפחות 6 תווים</small>' : ''}</label>
          <p class="form-err" id="authErr" role="alert"></p>
          <button class="btn primary block" type="submit">${reg ? 'הרשמה' : 'כניסה'}</button>
        </form>
        <p class="auth-note">אתר הדגמה: הנתונים נשמרים בדפדפן הזה בלבד.</p>
      </div></div></section>`;
  }
  function bindAuth() {
    document.querySelectorAll('.seg [data-mode]').forEach(b => b.addEventListener('click', () => { authMode = b.dataset.mode; render(); }));
    const f = $('#authForm'), err = $('#authErr');
    f.addEventListener('submit', async e => {
      e.preventDefault(); err.textContent = '';
      const v = Object.fromEntries(new FormData(f));
      try {
        if (authMode === 'register') {
          if ((v.full_name || '').trim().length < 2) throw new Error('נא למלא שם מלא');
          if (!/^\S+@\S+\.\S+$/.test(v.email || '')) throw new Error('כתובת האימייל לא תקינה');
          if ((v.password || '').length < 6) throw new Error('הסיסמה צריכה להכיל לפחות 6 תווים');
          const u = await DB.register(v.full_name, v.email, v.password);
          Session.set(u.user_id); toast(`נרשמת בהצלחה, ${u.full_name.split(' ')[0]}`);
        } else {
          const u = await DB.login(v.email || '', v.password || '');
          Session.set(u.user_id);
        }
        location.hash = '#/'; render();
      } catch (ex) { err.textContent = ex.message; }
    });
  }

  /* ============================================================
     החדרים שלי
     ============================================================ */
  function roomsView(u) {
    const rooms = DB.roomsOf(u.user_id), designs = DB.designsOfUser(u.user_id);
    const ready = designs.filter(d => d.status === S.READY).length;
    const head = rooms.length ? pageHead(`שלום, ${firstName(u)}`, 'החדרים שלי',
      'בחרו חדר כדי לעצב אותו מחדש, או העלו תמונה של חדר נוסף.',
      `<button class="btn primary" type="button" data-action="upload">${ICON('upload', 17)} העלאת חדר</button>`) : '';
    if (!rooms.length) return `<section class="hero">
        <img src="${RD.IMAGES.hero.src}" alt="">
        <div class="hero-in"><div class="eyebrow light">שלום, ${firstName(u)}</div>
          <h1>נתחיל מהחדר שלכם</h1>
          <p>צלמו חדר בבית, העלו את התמונה ובחרו סגנון. ה-AI ייצור הדמיה, ותוכלו לנסות כמה סגנונות על אותו חדר.</p>
          <button class="btn primary lg" type="button" data-action="upload">${ICON('upload', 18)} העלאת החדר הראשון</button></div></section>
        <section class="steps">${[['upload', 'מעלים תמונה', 'תמונה של החדר, ולצידה סוג החדר: סלון, חדר שינה, מטבח וכו׳.'],
          ['styles', 'בוחרים סגנון', 'סקנדינבי, בוהו, יפני, תעשייתי ועוד. לכל סגנון הוראה קבועה שנשלחת למודל.'],
          ['spark', 'מקבלים הדמיה', 'ה-AI מעצב את החדר. ההדמיות נשמרות, ואפשר לשמור גם הדמיות של אחרים מהגלריה.']]
          .map(([ic, t, p], i) => `<div class="step"><span class="step-n">0${i + 1}</span>${ICON(ic, 22)}<h3>${t}</h3><p>${p}</p></div>`).join('')}</section>`;
    return `${head}
      <div class="stats"><div><b>${rooms.length}</b><span>חדרים</span></div><div><b>${ready}</b><span>הדמיות מוכנות</span></div>
        <div><b>${DB.favoritesOf(u.user_id).length}</b><span>מועדפים</span></div></div>
      <section class="grid rooms">${rooms.map(r => {
        const ds = DB.designsOfRoom(r.room_id), pend = ds.filter(d => d.status === S.PENDING).length;
        return `<a class="room-card" href="#/room/${r.room_id}">
          <span class="media"><img src="${esc(r.image)}" alt="${roomType(r)}" loading="lazy"></span>
          <span class="rc-body"><span class="tag">${roomType(r)}</span>
            <span class="rc-meta">${ds.length ? `${ds.length} ${ds.length === 1 ? 'הדמיה' : 'הדמיות'}` : 'עוד אין הדמיות'}${pend ? ` · <em class="live">${pend} בתהליך</em>` : ''}</span></span></a>`;
      }).join('')}
        <button class="room-card add" type="button" data-action="upload"><span>${ICON('plus', 26)}</span><b>חדר חדש</b></button></section>
      ${designs.length ? `<section class="sec"><div class="sec-head"><h2>ההדמיות שלי</h2><span class="count">${designs.length}</span></div>
        <div class="grid designs">${designs.slice(0, 8).map(d => designCard(d)).join('')}</div></section>` : ''}`;
  }

  /* ---------- העלאת חדר ---------- */
  function openUpload() {
    let dataUrl = null, type = RD.ROOM_TYPES[0].he;
    const d = Modal.open(`<form id="upForm" novalidate>
      <div class="dlg-body"><div class="eyebrow">חדר חדש</div><h3 class="dlg-title">העלאת תמונה של חדר</h3>
        <label class="drop" id="drop"><input type="file" id="file" accept="image/*" hidden>
          <span class="drop-in">${ICON('image', 28)}<b>בחירת תמונה</b><small>או גרירה לכאן · JPG / PNG</small></span>
          <img id="prev" alt="" hidden></label>
        <div class="fld"><span>סוג החדר</span><div class="chips" id="types">${RD.ROOM_TYPES.map((t, i) =>
          `<button type="button" class="chip${i ? '' : ' on'}" data-t="${esc(t.he)}">${esc(t.he)}</button>`).join('')}</div></div>
        <p class="form-err" id="upErr" role="alert"></p></div>
      <div class="dlg-foot"><button class="btn primary" type="submit" id="upSave">שמירת החדר</button>
        <button class="btn ghost" type="button" data-action="close-dlg">ביטול</button></div></form>`);
    const file = d.querySelector('#file'), prev = d.querySelector('#prev'), drop = d.querySelector('#drop'), err = d.querySelector('#upErr');
    async function take(f) {
      if (!f || !f.type.startsWith('image/')) { err.textContent = 'נא לבחור קובץ תמונה'; return; }
      err.textContent = ''; drop.classList.add('loading');
      try { dataUrl = await AI.toJpeg(f, 1400, 0.85); prev.src = dataUrl; prev.hidden = false; drop.classList.add('has'); }
      catch (e) { err.textContent = 'לא הצלחתי לקרוא את התמונה. נסו קובץ JPG או PNG.'; }
      drop.classList.remove('loading');
    }
    file.addEventListener('change', () => take(file.files[0]));
    ['dragover', 'dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => take(e.dataTransfer.files[0]));
    d.querySelectorAll('#types .chip').forEach(c => c.addEventListener('click', () => {
      d.querySelectorAll('#types .chip').forEach(x => x.classList.toggle('on', x === c)); type = c.dataset.t;
    }));
    d.querySelector('#upForm').addEventListener('submit', e => {
      e.preventDefault();
      if (!dataUrl) { err.textContent = 'נא לבחור תמונה של החדר'; return; }
      const room = DB.addRoom(Session.id, type, dataUrl);
      Modal.close(); toast('החדר נשמר. עכשיו בוחרים סגנון.');
      location.hash = `#/room/${room.room_id}`;
    });
  }

  /* ============================================================
     חדר: תמונה מקורית, בחירת סגנון, ההדמיות של החדר
     ============================================================ */
  function roomView(u) {
    const r = DB.room(route.id);
    if (!r || r.user_id !== u.user_id) return notFound('החדר לא נמצא', 'ייתכן שהוא נמחק, או שהוא שייך למשתמש אחר.');
    const ds = DB.designsOfRoom(r.room_id);
    const st = pickedStyle && DB.style(pickedStyle);
    return `<nav class="crumbs"><a href="#/">החדרים שלי</a>${ICON('back', 14)}<span>${roomType(r)}</span></nav>
      <div class="room-layout">
        <figure class="orig"><div class="media"><img src="${esc(r.image)}" alt="התמונה המקורית"></div>
          <figcaption><span class="tag">${roomType(r)}</span><span class="muted">הועלה ב-${fmtDate(r.created_at)}</span>
            <button class="link danger" type="button" data-action="del-room" data-id="${r.room_id}">${ICON('trash', 15)} מחיקת החדר</button></figcaption></figure>
        <section class="panel make">
          <div class="eyebrow">הדמיה חדשה</div><h2>באיזה סגנון לעצב את החדר?</h2>
          <div class="style-pick">${RD.STYLES.map(s => `<button type="button" class="sp${pickedStyle === s.style_id ? ' on' : ''}" data-action="pick" data-id="${s.style_id}" aria-pressed="${pickedStyle === s.style_id}">
            <span class="sp-img"><img src="${s.preview_image}" alt="" loading="lazy" onerror="this.parentNode.classList.add('noimg')"></span>
            <span class="sp-name">${esc(s.name)}</span><span class="sp-check">${ICON('check', 14)}</span></button>`).join('')}</div>
          <div class="prompt-preview${st ? '' : ' idle'}"><div class="pp-head">${ICON('spark', 15)} הפרומפט שיישלח למודל</div>
            ${st ? `<code dir="ltr">${promptHtml(RD.buildPrompt(r.room_type, st), r.room_type, st)}</code>` : '<p>בחרו סגנון כדי לראות את הפרומפט המלא.</p>'}</div>
          <button class="btn primary block lg" type="button" data-action="create" data-id="${r.room_id}" ${st ? '' : 'disabled'}>${ICON('spark', 18)} יצירת הדמיה${st ? ` בסגנון ${esc(st.name)}` : ''}</button>
        </section></div>
      <section class="sec"><div class="sec-head"><h2>ההדמיות של החדר</h2><span class="count">${ds.length}</span></div>
        ${ds.length ? `<div class="grid designs">${ds.map(d => designCard(d)).join('')}</div>`
          : `<p class="muted soft-note">עוד אין הדמיות. אפשר לייצר מאותו חדר כמה הדמיות, למשל אותו חדר בשלושה סגנונות.</p>`}</section>`;
  }

  /* הדגשת שני החלקים של final_prompt: סוג החדר וה-ai_prompt של הסגנון */
  function promptHtml(prompt, roomTypeHe, style) {
    const rt = (RD.ROOM_TYPES.find(x => x.he === roomTypeHe) || {}).en;
    let html = esc(prompt);
    if (style && style.ai_prompt) html = html.replace(esc(style.ai_prompt), `<mark class="m-style">${esc(style.ai_prompt)}</mark>`);
    if (rt) html = html.replace(esc(RD.PROMPT_PARTS.head + rt), esc(RD.PROMPT_PARTS.head) + `<mark class="m-room">${esc(rt)}</mark>`);
    return html;
  }

  /* ============================================================
     הדמיה
     ============================================================ */
  function designView(u) {
    const d = DB.design(route.id);
    if (!d) return notFound('ההדמיה לא נמצאה', 'ייתכן שהיא נמחקה.');
    const st = DB.style(d.style_id), r = DB.room(d.room_id), owner = DB.ownerOf(d), mine = owner && owner.user_id === u.user_id;
    if (!mine && d.status !== S.READY) return notFound('ההדמיה עוד לא מוכנה', 'הדמיות של משתמשים אחרים מוצגות רק כשהן מוכנות.');
    const back = mine ? `<a href="#/">החדרים שלי</a>${ICON('back', 14)}<a href="#/room/${r.room_id}">${roomType(r)}</a>` : `<a href="#/gallery">גלריה</a>`;
    const rec = [['design_id', d.design_id], ['room_id', d.room_id], ['style_id', d.style_id], ['status', d.status], ['created_at', fmtDate(d.created_at, true)]];
    return `<nav class="crumbs">${back}${ICON('back', 14)}<span>הדמיה ${d.design_id}</span></nav>
      <header class="d-head"><div><div class="eyebrow">${roomType(r)} · ${mine ? 'ההדמיה שלי' : `מאת ${esc(owner ? owner.full_name : '')}`}</div>
        <h1>${esc(r.room_type)} בסגנון ${esc(st.name)}</h1></div>
        <div class="d-actions">${statusPill(d)}${favBtn(d, true)}
          ${mine && d.status === S.FAILED ? `<button class="btn" type="button" data-action="retry" data-id="${d.design_id}">${ICON('refresh', 16)} ניסיון חוזר</button>` : ''}
          ${mine ? `<button class="icon-btn" type="button" data-action="del-design" data-id="${d.design_id}" title="מחיקת ההדמיה" aria-label="מחיקת ההדמיה">${ICON('trash', 18)}</button>` : ''}</div></header>
      <section class="compare">
        <figure><figcaption>לפני · התמונה המקורית</figcaption><div class="media"><img src="${esc(r.image)}" alt="התמונה המקורית"></div></figure>
        <figure class="after"><figcaption>אחרי · ${esc(st.name)}</figcaption><div class="media">${designMedia(d, { large: true })}</div></figure>
      </section>
      <section class="d-info">
        <div class="panel prompt-box"><div class="pb-head"><div><div class="eyebrow">final_prompt</div><h2>הפרומפט שנשלח בפועל למודל</h2></div>
          <button class="btn sm ghost" type="button" data-action="copy">${ICON('copy', 15)} העתקה</button></div>
          <code dir="ltr" id="fp">${promptHtml(d.final_prompt, r.room_type, st)}</code>
          <div class="pb-legend"><span><mark class="m-room">&nbsp;</mark> סוג החדר (מטבלת Rooms)</span><span><mark class="m-style">&nbsp;</mark> ai_prompt של הסגנון (מטבלת Styles)</span></div></div>
        <div class="panel rec"><div class="eyebrow">Designs</div><h2>הרשומה בטבלה</h2>
          <dl>${rec.map(([k, v]) => `<div><dt dir="ltr">${k}</dt><dd>${k === 'status' ? statusPill(d) : esc(v)}</dd></div>`).join('')}</dl>
          <p class="muted small">ההדמיה מחברת את חדר ${d.room_id} (${roomType(r)}) לסגנון ${d.style_id} (${esc(st.name)}).</p></div>
      </section>`;
  }

  /* ============================================================
     גלריה ציבורית
     ============================================================ */
  function galleryView() {
    let ds = DB.all('designs').filter(d => d.status === S.READY).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const counts = {}; ds.forEach(d => counts[d.style_id] = (counts[d.style_id] || 0) + 1);
    if (galleryFilter) ds = ds.filter(d => d.style_id === galleryFilter);
    return `${pageHead('הגלריה הציבורית', 'השראה מחדרים של אחרים', 'כל ההדמיות המוכנות של המשתמשים באתר. לב שומר הדמיה במועדפים שלכם.')}
      <div class="chips filter">${[{ style_id: 0, name: 'הכול' }].concat(RD.STYLES).map(s =>
        `<button type="button" class="chip${galleryFilter === s.style_id ? ' on' : ''}" data-action="gfilter" data-id="${s.style_id}">${esc(s.name)}${s.style_id && counts[s.style_id] ? ` <small>${counts[s.style_id]}</small>` : ''}</button>`).join('')}</div>
      ${ds.length ? `<div class="grid designs gallery">${ds.map(d => designCard(d, { showOwner: true })).join('')}</div>`
        : empty('gallery', galleryFilter ? 'אין עדיין הדמיות בסגנון הזה' : 'הגלריה עוד ריקה', 'הדמיות שמוכנות מופיעות כאן באופן אוטומטי.',
          `<a class="btn primary" href="#/">${ICON('spark', 16)} ליצירת הדמיה</a>`)}`;
  }

  /* ============================================================
     מועדפים
     ============================================================ */
  function favoritesView(u) {
    const ds = DB.favoritesOf(u.user_id);
    return `${pageHead('המועדפים שלי', 'הדמיות ששמרתי', 'הדמיות שלכם ושל אחרים מהגלריה הציבורית.')}
      ${ds.length ? `<div class="grid designs">${ds.map(d => designCard(d, { showOwner: true })).join('')}</div>`
        : empty('heart', 'עוד לא שמרתם הדמיות', 'לחצו על הלב בהדמיה שאהבתם, והיא תישמר כאן.', `<a class="btn primary" href="#/gallery">${ICON('gallery', 16)} לגלריה</a>`)}`;
  }

  /* ============================================================
     סגנונות (טבלה קבועה)
     ============================================================ */
  function stylesView() {
    const used = {}; DB.all('designs').forEach(d => used[d.style_id] = (used[d.style_id] || 0) + 1);
    return `${pageHead('טבלת Styles', 'הסגנונות', 'טבלה קבועה שממולאת מראש. לכל סגנון תמונת תצוגה ו-ai_prompt, ההוראה שנשלחת למודל.')}
      <div class="styles-list">${RD.STYLES.map(s => `<article class="style-row">
        <div class="media"><img src="${s.preview_image}" alt="סגנון ${esc(s.name)}" loading="lazy" onerror="this.parentNode.classList.add('noimg')"></div>
        <div class="sr-body"><div class="sr-top"><h2>${esc(s.name)}</h2><span class="muted small" dir="ltr">style_id ${s.style_id}</span>
          <span class="spacer"></span><span class="muted small">${used[s.style_id] || 0} הדמיות</span></div>
          <div class="eyebrow">ai_prompt</div><code dir="ltr">${esc(s.ai_prompt)}</code></div></article>`).join('')}</div>`;
  }

  function notFound(t, p) { return empty('alert', t, p, `<a class="btn" href="#/">${ICON('arrow', 16)} לחדרים שלי</a>`); }

  /* ============================================================
     הגדרות AI
     ============================================================ */
  function openAiSettings() {
    const k = AI.key;
    const d = Modal.open(`<form id="aiForm"><div class="dlg-body"><div class="eyebrow">הגדרות AI</div><h3 class="dlg-title">המודל שיוצר את ההדמיות</h3>
      <p class="muted">ההדמיות נוצרות במודל FLUX דרך Pollinations.ai. ${k ? '<b>מצב נוכחי: מפתח אישי.</b>' : '<b>מצב נוכחי: השירות החינמי</b>, הדמיה אחת בכל 45 שניות בערך, ולכן הדמיות נוספות ממתינות בתור.'}</p>
      <label class="fld"><span>מפתח אישי (לא חובה)</span><input name="key" dir="ltr" autocomplete="off" spellcheck="false" placeholder="sk_…" value="${esc(k)}">
        <small>מפתח מ-enter.pollinations.ai מבטל את ההמתנה. הוא נשמר רק בדפדפן הזה ולא נכנס לקוד באתר. אל תשתמשו כאן במפתח שמשותף לאחרים.</small></label></div>
      <div class="dlg-foot"><button class="btn primary" type="submit">שמירה</button>${k ? '<button class="btn ghost" type="button" id="aiClear">הסרת המפתח</button>' : ''}
        <button class="btn ghost" type="button" data-action="close-dlg">ביטול</button></div></form>`);
    d.querySelector('#aiForm').addEventListener('submit', e => { e.preventDefault(); AI.setKey(new FormData(e.target).get('key') || ''); Modal.close(); toast('ההגדרות נשמרו'); });
    const c = d.querySelector('#aiClear'); if (c) c.addEventListener('click', () => { AI.setKey(''); Modal.close(); toast('המפתח הוסר'); });
  }

  /* ============================================================
     פעולות
     ============================================================ */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    const id = Number(b.dataset.id), a = b.dataset.action;
    if (a === 'upload') openUpload();
    else if (a === 'logout') { Session.set(null); location.hash = '#/'; render(); }
    else if (a === 'ai-settings') openAiSettings();
    else if (a === 'pick') { pickedStyle = id; const y = scrollY; render(); scrollTo(0, y); }
    else if (a === 'gfilter') { galleryFilter = id; render(); }
    else if (a === 'create') {
      if (!pickedStyle) return;
      const d = DB.addDesign(id, pickedStyle); AI.enqueue(d.design_id);
      toast(`ההדמיה בסגנון ${DB.style(pickedStyle).name} בתהליך`);
      pickedStyle = null;
    }
    else if (a === 'fav') {
      e.preventDefault();
      const on = DB.toggleFav(Session.id, id); toast(on ? 'נשמר במועדפים' : 'הוסר מהמועדפים');
    }
    else if (a === 'retry') {
      e.preventDefault();
      DB.updateDesign(id, { status: S.PENDING, image: null }); AI.enqueue(id);
    }
    else if (a === 'del-design') {
      const d = DB.design(id);
      if (await Modal.confirm({ title: 'למחוק את ההדמיה?', text: 'ההדמיה תוסר גם מהמועדפים של כל מי ששמר אותה.', ok: 'מחיקה', danger: true })) {
        const rid = d.room_id; DB.deleteDesign(id); toast('ההדמיה נמחקה'); location.hash = `#/room/${rid}`;
      }
    }
    else if (a === 'del-room') {
      const n = DB.designsOfRoom(id).length;
      if (await Modal.confirm({ title: 'למחוק את החדר?', text: n ? `יימחקו גם ${n === 1 ? 'ההדמיה' : `${n} הדמיות`} של החדר, וההדמיות יוסרו מהמועדפים.` : 'התמונה המקורית תימחק.', ok: 'מחיקה', danger: true })) {
        DB.deleteRoom(id); toast('החדר נמחק'); location.hash = '#/';
      }
    }
    else if (a === 'copy') {
      const t = $('#fp').textContent;
      try { await navigator.clipboard.writeText(t); toast('הפרומפט הועתק'); } catch (x) { toast('ההעתקה לא הצליחה', 'err'); }
    }
  });

  /* ---------- הפעלה ---------- */
  (async function start() {
    await DB.init();
    if (Session.id && !DB.user(Session.id)) Session.set(null);
    render();
    AI.resume();
    if (!DB.persistent) toast('הדפדפן לא מאפשר שמירה. הנתונים יימחקו ברענון.', 'err');
  })();
})();
