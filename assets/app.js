/* ============================================================
   RoomDesign – the app
   Screens: My rooms, Room, Design, Public gallery, Favorites, Styles
   ============================================================ */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const view = () => $('#view');
  const S = RD.STATUS;
  let route = { name: '', id: null };
  let galleryFilter = 0;
  let pickedStyle = null;

  /* ---------- routing ---------- */
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [name, id] = h.split('/');
    return { name: name || 'rooms', id: id ? Number(id) : null };
  }
  const VIEWS = { rooms: roomsView, room: roomView, design: designView, gallery: galleryView, favorites: favoritesView, styles: stylesView };
  const TITLES = { rooms: 'My rooms', room: 'Room', design: 'Design', gallery: 'Public gallery', favorites: 'Favorites', styles: 'Styles' };
  function render() {
    route = parse();
    const u = Session.user();
    const fn = VIEWS[route.name] || roomsView;
    renderTopbar({ room: 'rooms', design: '' }[route.name] ?? route.name);
    view().innerHTML = fn(u);
    document.title = (TITLES[route.name] || 'RoomDesign') + ' · RoomDesign';
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

  /* live updates: re-render on data changes; progress lines update in place */
  let rT;
  window.addEventListener('rd:change', () => { clearTimeout(rT); rT = setTimeout(() => { const y = scrollY; render(); scrollTo(0, y); }, 30); });
  window.addEventListener('rd:progress', () => refreshProgress());
  setInterval(refreshProgress, 1000);
  function refreshProgress() {
    document.querySelectorAll('[data-progress]').forEach(el => {
      const t = AI.label(Number(el.dataset.progress)); if (el.textContent !== t) el.textContent = t;
    });
  }
  window.addEventListener('rd:ai-error', e => toast(e.detail, 'err'));
  window.addEventListener('rd:save-error', () => toast('The browser is out of storage. Delete some old rooms.', 'err'));

  /* ---------- components ---------- */
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  function statusPill(d) {
    const cls = { [S.PENDING]: 'pending', [S.READY]: 'ready', [S.FAILED]: 'failed' }[d.status];
    return `<span class="pill ${cls}"><i></i>${esc(d.status)}</span>`;
  }
  const canEdit = d => { const o = DB.ownerOf(d); return o && o.user_id === Session.user().user_id; };

  function designMedia(d, { large } = {}) {
    const room = DB.room(d.room_id);
    if (d.status === S.READY) return `<img src="${esc(d.image)}" alt="${esc(DB.style(d.style_id).name)} design" loading="lazy" onerror="this.closest('.media').classList.add('broken')">`;
    if (d.status === S.PENDING) return `<div class="gen${large ? ' lg' : ''}">
        ${room ? `<img class="gen-bg" src="${esc(room.image)}" alt="">` : ''}
        <div class="gen-veil"></div><div class="gen-sweep"></div>
        <div class="gen-center"><span class="orb">${ICON('spark', large ? 32 : 24)}</span>
          <span class="gen-t">Creating your design</span><span class="gen-s" data-progress="${d.design_id}">${esc(AI.label(d.design_id))}</span></div></div>`;
    return `<div class="fail${large ? ' lg' : ''}">${room ? `<img class="gen-bg" src="${esc(room.image)}" alt="">` : ''}<div class="fail-in">${ICON('alert', large ? 26 : 20)}
      <span>Generation failed</span>${canEdit(d) ? `<button class="btn sm" type="button" data-action="retry" data-id="${d.design_id}">${ICON('refresh', 15)} Try again</button>` : ''}</div></div>`;
  }

  function favBtn(d, withCount) {
    if (d.status !== S.READY) return '';
    const uid = Session.user().user_id, on = DB.isFav(uid, d.design_id), n = DB.favCount(d.design_id);
    const t = on ? 'Remove from favorites' : 'Save to favorites';
    return `<button class="fav${on ? ' on' : ''}" type="button" data-action="fav" data-id="${d.design_id}" aria-pressed="${on}" title="${t}" aria-label="${t}">${ICON('heart', 18)}${withCount && n ? `<b>${n}</b>` : ''}</button>`;
  }

  function designCard(d, { showOwner } = {}) {
    const st = DB.style(d.style_id), room = DB.room(d.room_id);
    return `<article class="d-card">
      <a class="media" href="#/design/${d.design_id}" aria-label="Design ${d.design_id}">${designMedia(d)}</a>
      ${statusPill(d)}${favBtn(d, true)}
      <div class="d-body"><div><b>${esc(st.name)}</b><span class="dot-sep"></span><span>${room ? esc(room.room_type) : ''}</span></div>
        <small>${fmtDate(d.created_at)}</small></div></article>`;
  }

  const empty = (icon, title, text, action) =>
    `<div class="empty"><span class="empty-ic">${ICON(icon, 26)}</span><h3>${title}</h3><p>${text}</p>${action || ''}</div>`;
  const pageHead = (eyebrow, title, text, actions) => `<header class="page-head"><div>
      ${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ''}<h1>${title}</h1>${text ? `<p class="lead">${text}</p>` : ''}</div>
      ${actions ? `<div class="ph-actions">${actions}</div>` : ''}</header>`;

  /* ============================================================
     My rooms
     ============================================================ */
  function roomsView(u) {
    const rooms = DB.roomsOf(u.user_id), designs = DB.designsOfUser(u.user_id);
    const ready = designs.filter(d => d.status === S.READY).length;
    if (!rooms.length) return `<section class="hero">
        <img src="${RD.IMAGES.hero.src}" alt="">
        <div class="hero-in"><div class="eyebrow light">AI room redesign</div>
          <h1>Your room, in any style you like</h1>
          <p>Upload a photo of a room, pick a style, and the AI creates a design. Try several styles on the same room.</p>
          <button class="btn primary lg" type="button" data-action="upload">${ICON('upload', 18)} Upload your first room</button></div></section>
        <section class="steps">${[['upload', 'Upload a photo', 'A photo of the room, plus its type: living room, bedroom, kitchen and so on.'],
          ['styles', 'Pick a style', 'Scandinavian, Boho, Japanese, Industrial and more. Each style has a fixed instruction for the model.'],
          ['spark', 'Get a design', 'The AI redesigns the room. Every design is saved, and you can keep the ones you love in Favorites.']]
          .map(([ic, t, p], i) => `<div class="step"><span class="step-n">0${i + 1}</span>${ICON(ic, 22)}<h3>${t}</h3><p>${p}</p></div>`).join('')}</section>`;
    return `${pageHead('Your space', 'My rooms', 'Open a room to redesign it, or upload a photo of another room.',
        `<button class="btn primary" type="button" data-action="upload">${ICON('upload', 17)} Upload a room</button>`)}
      <div class="stats"><div><b>${rooms.length}</b><span>${rooms.length === 1 ? 'room' : 'rooms'}</span></div><div><b>${ready}</b><span>ready designs</span></div>
        <div><b>${DB.favoritesOf(u.user_id).length}</b><span>favorites</span></div></div>
      <section class="grid rooms">${rooms.map(r => {
        const ds = DB.designsOfRoom(r.room_id), pend = ds.filter(d => d.status === S.PENDING).length;
        return `<a class="room-card" href="#/room/${r.room_id}">
          <span class="media"><img src="${esc(r.image)}" alt="${esc(r.room_type)}" loading="lazy"></span>
          <span class="rc-body"><span class="tag">${esc(r.room_type)}</span>
            <span class="rc-meta">${ds.length ? plural(ds.length, 'design', 'designs') : 'No designs yet'}${pend ? ` · <em class="live">${pend} in progress</em>` : ''}</span></span></a>`;
      }).join('')}
        <button class="room-card add" type="button" data-action="upload"><span>${ICON('plus', 26)}</span><b>New room</b></button></section>
      ${designs.length ? `<section class="sec"><div class="sec-head"><h2>My designs</h2><span class="count">${designs.length}</span></div>
        <div class="grid designs">${designs.slice(0, 8).map(d => designCard(d)).join('')}</div></section>` : ''}`;
  }

  /* ---------- upload a room ---------- */
  function openUpload() {
    let dataUrl = null, type = RD.ROOM_TYPES[0].label;
    const d = Modal.open(`<form id="upForm" novalidate>
      <div class="dlg-body"><div class="eyebrow">New room</div><h3 class="dlg-title">Upload a photo of a room</h3>
        <label class="drop" id="drop"><input type="file" id="file" accept="image/*" hidden>
          <span class="drop-in">${ICON('image', 28)}<b>Choose a photo</b><small>or drop it here · JPG / PNG</small></span>
          <img id="prev" alt="" hidden></label>
        <div class="fld"><span>Room type</span><div class="chips" id="types">${RD.ROOM_TYPES.map((t, i) =>
          `<button type="button" class="chip${i ? '' : ' on'}" data-t="${esc(t.label)}">${esc(t.label)}</button>`).join('')}</div></div>
        <p class="form-err" id="upErr" role="alert"></p></div>
      <div class="dlg-foot"><button class="btn primary" type="submit" id="upSave">Save room</button>
        <button class="btn ghost" type="button" data-action="close-dlg">Cancel</button></div></form>`);
    const file = d.querySelector('#file'), prev = d.querySelector('#prev'), drop = d.querySelector('#drop'), err = d.querySelector('#upErr');
    async function take(f) {
      if (!f || !f.type.startsWith('image/')) { err.textContent = 'Please choose an image file.'; return; }
      err.textContent = ''; drop.classList.add('loading');
      try { dataUrl = await AI.toJpeg(f, 1400, 0.85); prev.src = dataUrl; prev.hidden = false; drop.classList.add('has'); }
      catch (e) { err.textContent = "Couldn't read this image. Try a JPG or PNG file."; }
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
      if (!dataUrl) { err.textContent = 'Please choose a photo of the room.'; return; }
      const room = DB.addRoom(Session.user().user_id, type, dataUrl);
      Modal.close(); toast('Room saved. Now pick a style.');
      location.hash = `#/room/${room.room_id}`;
    });
  }

  /* ============================================================
     Room: original photo, style picker, the room's designs
     ============================================================ */
  function roomView(u) {
    const r = DB.room(route.id);
    if (!r || r.user_id !== u.user_id) return notFound('Room not found', 'It may have been deleted, or it belongs to another user.');
    const ds = DB.designsOfRoom(r.room_id);
    const st = pickedStyle && DB.style(pickedStyle);
    return `<nav class="crumbs"><a href="#/">My rooms</a>${ICON('back', 14)}<span>${esc(r.room_type)}</span></nav>
      <div class="room-layout">
        <figure class="orig"><div class="media"><img src="${esc(r.image)}" alt="Original photo"></div>
          <figcaption><span class="tag">${esc(r.room_type)}</span><span class="muted">Uploaded ${fmtDate(r.created_at)}</span>
            <button class="link danger" type="button" data-action="del-room" data-id="${r.room_id}">${ICON('trash', 15)} Delete room</button></figcaption></figure>
        <section class="panel make">
          <div class="eyebrow">New design</div><h2>Which style should we try?</h2>
          <div class="style-pick">${RD.STYLES.map(s => `<button type="button" class="sp${pickedStyle === s.style_id ? ' on' : ''}" data-action="pick" data-id="${s.style_id}" aria-pressed="${pickedStyle === s.style_id}">
            <span class="sp-img"><img src="${s.preview_image}" alt="" loading="lazy" onerror="this.parentNode.classList.add('noimg')"></span>
            <span class="sp-name">${esc(s.name)}</span><span class="sp-check">${ICON('check', 14)}</span></button>`).join('')}</div>
          <div class="prompt-preview${st ? '' : ' idle'}"><div class="pp-head">${ICON('spark', 15)} Prompt that will be sent to the model
            <button type="button" class="mode-tag${AI.mode === 'edit' ? ' on' : ''}" data-action="ai-settings">${AI.mode === 'edit' ? 'Gemini · edits your photo' : 'Free tier · text only'}</button></div>
            ${st ? `<code>${promptHtml(RD.buildPrompt(r.room_type, st, AI.mode), r.room_type, st)}</code>` : '<p>Pick a style to see the full prompt.</p>'}</div>
          <button class="btn primary block lg" type="button" data-action="create" data-id="${r.room_id}" ${st ? '' : 'disabled'}>${ICON('spark', 18)} Create design${st ? ` · ${esc(st.name)}` : ''}</button>
        </section></div>
      <section class="sec"><div class="sec-head"><h2>Designs of this room</h2><span class="count">${ds.length}</span></div>
        ${ds.length ? `<div class="grid designs">${ds.map(d => designCard(d)).join('')}</div>`
          : `<p class="muted soft-note">No designs yet. One room can produce many designs, for example the same room in three styles.</p>`}</section>`;
  }

  /* highlight the two parts of final_prompt: the room type and the style's ai_prompt */
  function promptHtml(prompt, roomType, style) {
    let html = esc(prompt);
    if (style && style.ai_prompt) html = html.replace(esc(style.ai_prompt), `<mark class="m-style">${esc(style.ai_prompt)}</mark>`);
    const rt = esc(RD.roomEn(roomType));
    html = html.replace(new RegExp(`(^|[^\\w])(${rt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=[^\\w]|$)`), `$1<mark class="m-room">$2</mark>`);
    return html;
  }

  /* ============================================================
     Design
     ============================================================ */
  function designView(u) {
    const d = DB.design(route.id);
    if (!d) return notFound('Design not found', 'It may have been deleted.');
    const st = DB.style(d.style_id), r = DB.room(d.room_id), owner = DB.ownerOf(d), mine = owner && owner.user_id === u.user_id;
    if (!mine && d.status !== S.READY) return notFound('This design is not ready yet', "Other users' designs appear once they are ready.");
    const back = mine ? `<a href="#/">My rooms</a>${ICON('back', 14)}<a href="#/room/${r.room_id}">${esc(r.room_type)}</a>` : `<a href="#/gallery">Gallery</a>`;
    const rec = [['design_id', d.design_id], ['room_id', d.room_id], ['style_id', d.style_id], ['status', d.status], ['created_at', fmtDate(d.created_at, true)]];
    return `<nav class="crumbs">${back}${ICON('back', 14)}<span>Design ${d.design_id}</span></nav>
      <header class="d-head"><div><div class="eyebrow">Design · ${esc(r.room_type)}</div>
        <h1>${esc(st.name)} ${esc(r.room_type.toLowerCase())}</h1></div>
        <div class="d-actions">${statusPill(d)}${favBtn(d, true)}
          ${mine && d.status === S.FAILED ? `<button class="btn" type="button" data-action="retry" data-id="${d.design_id}">${ICON('refresh', 16)} Try again</button>` : ''}
          ${mine ? `<button class="icon-btn" type="button" data-action="del-design" data-id="${d.design_id}" title="Delete design" aria-label="Delete design">${ICON('trash', 18)}</button>` : ''}</div></header>
      <section class="compare">
        <figure><figcaption>Before · original photo</figcaption><div class="media"><img src="${esc(r.image)}" alt="Original photo"></div></figure>
        <figure class="after"><figcaption>After · ${esc(st.name)}</figcaption><div class="media">${designMedia(d, { large: true })}</div></figure>
      </section>
      <section class="d-info">
        <div class="panel prompt-box"><div class="pb-head"><div><div class="eyebrow mono">final_prompt</div><h2>The prompt actually sent to the model</h2></div>
          <button class="btn sm ghost" type="button" data-action="copy">${ICON('copy', 15)} Copy</button></div>
          <code id="fp">${promptHtml(d.final_prompt, r.room_type, st)}</code>
          <div class="pb-legend"><span class="muted">${d.final_prompt.startsWith('Redesign the') ? 'Sent to Gemini together with the original photo' : 'Sent to the free tier as text only'}</span><span><mark class="m-room">&nbsp;</mark> room type (from Rooms)</span><span><mark class="m-style">&nbsp;</mark> the style's ai_prompt (from Styles)</span></div></div>
        <div class="panel rec"><div class="eyebrow mono">Designs</div><h2>The record</h2>
          <dl>${rec.map(([k, v]) => `<div><dt>${k}</dt><dd>${k === 'status' ? statusPill(d) : esc(v)}</dd></div>`).join('')}</dl>
          <p class="muted small">This design links room ${d.room_id} (${esc(r.room_type)}) to style ${d.style_id} (${esc(st.name)}).</p></div>
      </section>`;
  }

  /* ============================================================
     Public gallery
     ============================================================ */
  function galleryView() {
    let ds = DB.all('designs').filter(d => d.status === S.READY).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const counts = {}; ds.forEach(d => counts[d.style_id] = (counts[d.style_id] || 0) + 1);
    if (galleryFilter) ds = ds.filter(d => d.style_id === galleryFilter);
    return `${pageHead('Public gallery', 'Every finished design', 'All the ready designs on the site. Tap the heart to save one to your favorites.')}
      <div class="chips filter">${[{ style_id: 0, name: 'All' }].concat(RD.STYLES).map(s =>
        `<button type="button" class="chip${galleryFilter === s.style_id ? ' on' : ''}" data-action="gfilter" data-id="${s.style_id}">${esc(s.name)}${s.style_id && counts[s.style_id] ? ` <small>${counts[s.style_id]}</small>` : ''}</button>`).join('')}</div>
      ${ds.length ? `<div class="grid designs gallery">${ds.map(d => designCard(d, { showOwner: true })).join('')}</div>`
        : empty('gallery', galleryFilter ? 'No designs in this style yet' : 'The gallery is empty', 'Designs show up here automatically once they are ready.',
          `<a class="btn primary" href="#/">${ICON('spark', 16)} Create a design</a>`)}`;
  }

  /* ============================================================
     Favorites
     ============================================================ */
  function favoritesView(u) {
    const ds = DB.favoritesOf(u.user_id);
    return `${pageHead('My favorites', 'Saved designs', 'Designs you saved from your rooms and from the public gallery.')}
      ${ds.length ? `<div class="grid designs">${ds.map(d => designCard(d, { showOwner: true })).join('')}</div>`
        : empty('heart', 'No saved designs yet', 'Tap the heart on a design you like and it will appear here.', `<a class="btn primary" href="#/gallery">${ICON('gallery', 16)} Go to the gallery</a>`)}`;
  }

  /* ============================================================
     Styles (fixed table)
     ============================================================ */
  function stylesView() {
    const used = {}; DB.all('designs').forEach(d => used[d.style_id] = (used[d.style_id] || 0) + 1);
    return `${pageHead('The Styles table', 'Styles', 'A fixed table filled in advance. Each style has a preview image and an ai_prompt, the instruction sent to the model.')}
      <div class="styles-list">${RD.STYLES.map(s => `<article class="style-row">
        <div class="media"><img src="${s.preview_image}" alt="${esc(s.name)} style" loading="lazy" onerror="this.parentNode.classList.add('noimg')"></div>
        <div class="sr-body"><div class="sr-top"><h2>${esc(s.name)}</h2><span class="muted small mono">style_id ${s.style_id}</span>
          <span class="spacer"></span><span class="muted small">${plural(used[s.style_id] || 0, 'design', 'designs')}</span></div>
          <div class="eyebrow mono">ai_prompt</div><code>${esc(s.ai_prompt)}</code></div></article>`).join('')}</div>`;
  }

  function notFound(t, p) { return empty('alert', t, p, `<a class="btn" href="#/">${ICON('arrow', 16)} Back to my rooms</a>`); }

  /* ============================================================
     AI settings
     ============================================================ */
  function openAiSettings() {
    const k = AI.key;
    const d = Modal.open(`<form id="aiForm"><div class="dlg-body"><div class="eyebrow">AI settings</div><h3 class="dlg-title">The model behind the designs</h3>
      <div class="modes">
        <div class="mode${k ? ' on' : ''}"><b>Gemini · Nano Banana 2 Lite</b><span>Edits your actual photo: same room, walls and windows, new design. Needs a Gemini API key.</span></div>
        <div class="mode${k ? '' : ' on'}"><b>Free tier · Pollinations (FLUX)</b><span>No key needed, but the model gets text only and never sees your photo. About one image every 45 seconds.</span></div>
      </div>
      <label class="fld"><span>Gemini API key</span><input name="key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste a key from Google AI Studio" value="${esc(k)}">
        <small>Create one at aistudio.google.com. Image models are billed per image, so the key's project needs billing turned on. The key is stored only in this browser, never in the site's code. Tip: restrict it to the website achestny.github.io in Google Cloud.</small></label></div>
      <div class="dlg-foot"><button class="btn primary" type="submit">Save</button>${k ? '<button class="btn ghost" type="button" id="aiClear">Remove key</button>' : ''}
        <button class="btn ghost" type="button" data-action="close-dlg">Cancel</button></div></form>`);
    d.querySelector('#aiForm').addEventListener('submit', e => {
      e.preventDefault(); AI.setKey(new FormData(e.target).get('key') || ''); AI.nextAt = 0; Modal.close();
      toast(AI.key ? 'Gemini is on: designs will edit your photo' : 'Using the free tier'); render();
    });
    const c = d.querySelector('#aiClear'); if (c) c.addEventListener('click', () => { AI.setKey(''); Modal.close(); toast('Key removed · using the free tier'); render(); });
  }

  /* ============================================================
     Actions
     ============================================================ */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    const id = Number(b.dataset.id), a = b.dataset.action, uid = Session.user().user_id;
    if (a === 'upload') openUpload();
    else if (a === 'ai-settings') openAiSettings();
    else if (a === 'pick') { pickedStyle = id; const y = scrollY; render(); scrollTo(0, y); }
    else if (a === 'gfilter') { galleryFilter = id; render(); }
    else if (a === 'create') {
      if (!pickedStyle) return;
      const d = DB.addDesign(id, pickedStyle); AI.enqueue(d.design_id);
      toast(`${DB.style(pickedStyle).name} design is in progress`);
      pickedStyle = null;
    }
    else if (a === 'fav') {
      e.preventDefault();
      toast(DB.toggleFav(uid, id) ? 'Saved to favorites' : 'Removed from favorites');
    }
    else if (a === 'retry') {
      e.preventDefault();
      DB.updateDesign(id, { status: S.PENDING, image: null }); AI.enqueue(id);
    }
    else if (a === 'del-design') {
      const d = DB.design(id);
      if (await Modal.confirm({ title: 'Delete this design?', text: "It will also be removed from everyone's favorites.", ok: 'Delete', danger: true })) {
        const rid = d.room_id; DB.deleteDesign(id); toast('Design deleted'); location.hash = `#/room/${rid}`;
      }
    }
    else if (a === 'del-room') {
      const n = DB.designsOfRoom(id).length;
      if (await Modal.confirm({ title: 'Delete this room?', text: n ? `Its ${plural(n, 'design', 'designs')} will be deleted too and removed from favorites.` : 'The original photo will be deleted.', ok: 'Delete', danger: true })) {
        DB.deleteRoom(id); toast('Room deleted'); location.hash = '#/';
      }
    }
    else if (a === 'copy') {
      try { await navigator.clipboard.writeText($('#fp').textContent); toast('Prompt copied'); } catch (x) { toast("Couldn't copy", 'err'); }
    }
  });

  /* ---------- start ---------- */
  (async function start() {
    await DB.init();
    if (!DB.user(Session.id)) Session.set(DB.all('users')[0].user_id);
    render();
    AI.resume();
    if (!DB.persistent) toast("This browser doesn't allow storage. Data will be lost on refresh.", 'err');
  })();
})();
