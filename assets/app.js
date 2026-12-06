/* ============================================================
   RoomDesign – the app
   The user designs the room: for a room photo and a style they build a mood board
   (colors, inspiration images, notes). Finished boards appear in the public gallery.
   Screens: My rooms, Room, Design (mood board), Public gallery, Favorites, Styles
   ============================================================ */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const view = () => $('#view');
  const S = RD.STATUS;
  let route = { name: '', id: null };
  let galleryFilter = 0;
  let pickedStyle = null;
  let lastColor = '#B5735A';

  /* ---------- routing ---------- */
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const [name, id] = h.split('/');
    return { name: name || 'rooms', id: id ? Number(id) : null };
  }
  const VIEWS = { rooms: roomsView, room: roomView, design: designView, gallery: galleryView, favorites: favoritesView, styles: stylesView };
  const TITLES = { rooms: 'My rooms', room: 'Room', design: 'Mood board', gallery: 'Public gallery', favorites: 'Favorites', styles: 'Styles' };
  function render() {
    route = parse();
    const u = Session.user();
    renderTopbar({ room: 'rooms', design: '' }[route.name] ?? route.name);
    view().innerHTML = (VIEWS[route.name] || roomsView)(u);
    document.title = (TITLES[route.name] || 'RoomDesign') + ' · RoomDesign';
    if (route.name === 'design') bindDesign();
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  let rT;
  window.addEventListener('rd:change', () => { clearTimeout(rT); rT = setTimeout(() => { const y = scrollY; render(); scrollTo(0, y); }, 30); });
  window.addEventListener('rd:save-error', () => toast('The browser is out of storage. Delete some old rooms or images.', 'err'));

  /* ---------- components ---------- */
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const isMine = d => { const o = DB.ownerOf(d); return o && o.user_id === Session.user().user_id; };

  function statusPill(d) {
    return `<span class="pill ${d.status === S.FINISHED ? 'ready' : 'draft'}"><i></i>${esc(d.status)}</span>`;
  }
  function favBtn(d, withCount) {
    if (d.status !== S.FINISHED) return '';
    const on = DB.isFav(Session.user().user_id, d.design_id), n = DB.favCount(d.design_id);
    const t = on ? 'Remove from favorites' : 'Save to favorites';
    return `<button class="fav${on ? ' on' : ''}" type="button" data-action="fav" data-id="${d.design_id}" aria-pressed="${on}" title="${t}" aria-label="${t}">${ICON('heart', 18)}${withCount && n ? `<b>${n}</b>` : ''}</button>`;
  }
  function swatchStrip(d) {
    const cols = (d.board || []).filter(i => i.type === 'color').map(i => i.value);
    return cols.length ? `<span class="strip">${cols.map(c => `<i style="background:${esc(c)}"></i>`).join('')}</span>` : '';
  }
  function designCard(d) {
    const st = DB.style(d.style_id), room = DB.room(d.room_id);
    const thumb = d.image || (room && room.image);
    const n = (d.board || []).length;
    return `<article class="d-card">
      <a class="media" href="#/design/${d.design_id}" aria-label="Mood board ${d.design_id}"><img src="${esc(thumb)}" alt="${esc(st.name)} mood board" loading="lazy"></a>
      ${statusPill(d)}${favBtn(d, true)}
      <div class="d-body"><div><b>${esc(st.name)}</b><span class="dot-sep"></span><span>${room ? esc(room.room_type) : ''}</span></div>
        <small>${n ? plural(n, 'item', 'items') : 'Empty board'} · ${fmtDate(d.created_at)}</small></div></article>`;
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
    const finished = designs.filter(d => d.status === S.FINISHED).length;
    if (!rooms.length) return `<section class="hero">
        <img src="${RD.IMAGES.hero.src}" alt="">
        <div class="hero-in"><div class="eyebrow light">Room mood boards</div>
          <h1>Plan your room's new look</h1>
          <p>Upload a photo of a room, pick a style, and build a mood board around it: colors, inspiration images and notes. Try several styles on the same room.</p>
          <button class="btn primary lg" type="button" data-action="upload">${ICON('upload', 18)} Upload your first room</button></div></section>
        <section class="steps">${[['upload', 'Upload a photo', 'A photo of the room, plus its type: living room, bedroom, kitchen and so on.'],
          ['styles', 'Pick a style', 'Scandinavian, Boho, Japanese, Industrial and more. The style sets the direction for the board.'],
          ['spark', 'Build a mood board', 'Add colors, inspiration images and notes. Mark it finished to share it in the public gallery.']]
          .map(([ic, t, p], i) => `<div class="step"><span class="step-n">0${i + 1}</span>${ICON(ic, 22)}<h3>${t}</h3><p>${p}</p></div>`).join('')}</section>`;
    return `${pageHead('Your space', 'My rooms', 'Open a room to start a mood board, or upload a photo of another room.',
        `<button class="btn primary" type="button" data-action="upload">${ICON('upload', 17)} Upload a room</button>`)}
      <div class="stats"><div><b>${rooms.length}</b><span>${rooms.length === 1 ? 'room' : 'rooms'}</span></div><div><b>${designs.length}</b><span>${designs.length === 1 ? 'board' : 'boards'}</span></div>
        <div><b>${finished}</b><span>finished</span></div></div>
      <section class="grid rooms">${rooms.map(r => {
        const ds = DB.designsOfRoom(r.room_id);
        return `<a class="room-card" href="#/room/${r.room_id}">
          <span class="media"><img src="${esc(r.image)}" alt="${esc(r.room_type)}" loading="lazy"></span>
          <span class="rc-body"><span class="tag">${esc(r.room_type)}</span>
            <span class="rc-meta">${ds.length ? plural(ds.length, 'board', 'boards') : 'No boards yet'}</span></span></a>`;
      }).join('')}
        <button class="room-card add" type="button" data-action="upload"><span>${ICON('plus', 26)}</span><b>New room</b></button></section>
      ${designs.length ? `<section class="sec"><div class="sec-head"><h2>My mood boards</h2><span class="count">${designs.length}</span></div>
        <div class="grid designs">${designs.slice(0, 8).map(designCard).join('')}</div></section>` : ''}`;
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
      <div class="dlg-foot"><button class="btn primary" type="submit">Save room</button>
        <button class="btn ghost" type="button" data-action="close-dlg">Cancel</button></div></form>`);
    const file = d.querySelector('#file'), prev = d.querySelector('#prev'), drop = d.querySelector('#drop'), err = d.querySelector('#upErr');
    async function take(f) {
      if (!f || !f.type.startsWith('image/')) { err.textContent = 'Please choose an image file.'; return; }
      err.textContent = ''; drop.classList.add('loading');
      try { dataUrl = await Board.toJpeg(f, 1400, 0.85); prev.src = dataUrl; prev.hidden = false; drop.classList.add('has'); }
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
     Room: original photo, style picker, the room's boards
     ============================================================ */
  function roomView(u) {
    const r = DB.room(route.id);
    if (!r || r.user_id !== u.user_id) return notFound('Room not found', 'It may have been deleted.');
    const ds = DB.designsOfRoom(r.room_id);
    const st = pickedStyle && DB.style(pickedStyle);
    return `<nav class="crumbs"><a href="#/">My rooms</a>${ICON('back', 14)}<span>${esc(r.room_type)}</span></nav>
      <div class="room-layout">
        <figure class="orig"><div class="media"><img src="${esc(r.image)}" alt="Original photo"></div>
          <figcaption><span class="tag">${esc(r.room_type)}</span><span class="muted">Uploaded ${fmtDate(r.created_at)}</span>
            <button class="link danger" type="button" data-action="del-room" data-id="${r.room_id}">${ICON('trash', 15)} Delete room</button></figcaption></figure>
        <section class="panel make">
          <div class="eyebrow">New mood board</div><h2>Which style should we try?</h2>
          <div class="style-pick">${RD.STYLES.map(s => `<button type="button" class="sp${pickedStyle === s.style_id ? ' on' : ''}" data-action="pick" data-id="${s.style_id}" aria-pressed="${pickedStyle === s.style_id}">
            <span class="sp-img"><img src="${s.preview_image}" alt="" loading="lazy" onerror="this.parentNode.classList.add('noimg')"></span>
            <span class="sp-name">${esc(s.name)}</span><span class="sp-check">${ICON('check', 14)}</span></button>`).join('')}</div>
          <button class="btn primary block lg" type="button" data-action="create" data-id="${r.room_id}" ${st ? '' : 'disabled'}>${ICON('plus', 18)} Start a mood board${st ? ` · ${esc(st.name)}` : ''}</button>
        </section></div>
      <section class="sec"><div class="sec-head"><h2>Mood boards for this room</h2><span class="count">${ds.length}</span></div>
        ${ds.length ? `<div class="grid designs">${ds.map(designCard).join('')}</div>`
          : `<p class="muted soft-note">No boards yet. One room can have many boards, for example the same room in three styles.</p>`}</section>`;
  }

  /* ============================================================
     Design = the mood board
     ============================================================ */
  function boardTiles(d, editable) {
    const room = DB.room(d.room_id), st = DB.style(d.style_id);
    const x = i => editable ? `<button class="tile-x" type="button" data-action="rm-item" data-i="${i}" title="Remove" aria-label="Remove">${ICON('x', 14)}</button>` : '';
    const colors = (d.board || []).map((it, i) => ({ it, i })).filter(o => o.it.type === 'color');
    const others = (d.board || []).map((it, i) => ({ it, i })).filter(o => o.it.type !== 'color');
    return `<div class="board">
      <figure class="tile t-room"><img src="${esc(room.image)}" alt="The room"><figcaption>The room · ${esc(room.room_type)}</figcaption></figure>
      <figure class="tile t-style"><img src="${st.preview_image}" alt="" onerror="this.parentNode.classList.add('noimg')"><figcaption>Style · ${esc(st.name)}</figcaption></figure>
      ${colors.length ? `<div class="tile t-colors">${colors.map(({ it, i }) => `<div class="sw" style="--c:${esc(it.value)}"><span>${esc(it.value.toUpperCase())}</span>${x(i)}</div>`).join('')}</div>` : ''}
      ${others.map(({ it, i }) => it.type === 'image'
        ? `<figure class="tile t-img"><img src="${esc(it.src)}" alt="Inspiration">${x(i)}</figure>`
        : `<div class="tile t-note"><p>${esc(it.text)}</p>${x(i)}</div>`).join('')}
    </div>`;
  }

  function designView(u) {
    const d = DB.design(route.id);
    if (!d) return notFound('Board not found', 'It may have been deleted.');
    const st = DB.style(d.style_id), r = DB.room(d.room_id), mine = isMine(d);
    if (!mine && d.status !== S.FINISHED) return notFound('This board is not finished yet', 'Boards appear in the gallery once they are finished.');
    const back = mine ? `<a href="#/">My rooms</a>${ICON('back', 14)}<a href="#/room/${r.room_id}">${esc(r.room_type)}</a>` : `<a href="#/gallery">Gallery</a>`;
    const rec = [['design_id', d.design_id], ['room_id', d.room_id], ['style_id', d.style_id], ['status', d.status], ['board', plural((d.board || []).length, 'item', 'items')], ['created_at', fmtDate(d.created_at, true)]];
    return `<nav class="crumbs">${back}${ICON('back', 14)}<span>Mood board ${d.design_id}</span></nav>
      <header class="d-head"><div><div class="eyebrow">Mood board · ${esc(r.room_type)}</div>
        <h1>${esc(st.name)} ${esc(r.room_type.toLowerCase())}</h1></div>
        <div class="d-actions">${mine ? `<div class="seg-status" role="group" aria-label="Status">${[S.DRAFT, S.FINISHED].map(v =>
          `<button type="button" class="${d.status === v ? 'on' : ''}" data-action="status" data-v="${v}" aria-pressed="${d.status === v}">${v}</button>`).join('')}</div>` : statusPill(d)}
          ${favBtn(d, true)}
          ${mine ? `<button class="icon-btn" type="button" data-action="del-design" data-id="${d.design_id}" title="Delete board" aria-label="Delete board">${ICON('trash', 18)}</button>` : ''}</div></header>
      <div class="board-layout${mine ? '' : ' ro'}">
        ${boardTiles(d, mine)}
        ${mine ? `<aside class="panel add-panel">
          <div class="eyebrow">Add to the board</div>
          <div class="add-row"><span class="add-lbl">Color</span>
            <input type="color" id="colorIn" value="${lastColor}" aria-label="Pick a color">
            <button class="btn sm" type="button" data-action="add-color">${ICON('plus', 15)} Add color</button></div>
          <div class="add-row"><span class="add-lbl">Image</span>
            <label class="btn sm">${ICON('image', 15)} Upload image<input type="file" id="imgIn" accept="image/*" hidden></label></div>
          <div class="add-col"><span class="add-lbl">Note card</span>
            <textarea id="noteIn" rows="2" placeholder="e.g. Warm oak floor, linen curtains"></textarea>
            <button class="btn sm" type="button" data-action="add-note">${ICON('plus', 15)} Add note</button></div>
          <div class="add-col notes"><span class="add-lbl">Design notes <code>notes</code></span>
            <textarea id="notesIn" rows="5" placeholder="What you plan to change, budget, shopping list…">${esc(d.notes || '')}</textarea>
            <small class="muted" id="notesSaved">Saved automatically</small></div>
        </aside>` : `<aside class="panel add-panel"><div class="eyebrow">Design notes</div><p class="ro-notes">${d.notes ? esc(d.notes) : '<span class="muted">No notes.</span>'}</p></aside>`}
      </div>
      <section class="panel rec rec-wide"><div class="eyebrow mono">Designs</div><h2>The record</h2>
        <dl>${rec.map(([k, v]) => `<div><dt>${k}</dt><dd>${k === 'status' ? statusPill(d) : esc(v)}</dd></div>`).join('')}</dl>
        <p class="muted small">This board links room ${d.room_id} (${esc(r.room_type)}) to style ${d.style_id} (${esc(st.name)}). ${d.status === S.FINISHED ? 'It is finished, so it appears in the public gallery.' : 'It is a draft, so only you can see it.'}</p></section>`;
  }

  /* re-draw the thumbnail (Designs.image) after the board changes */
  async function refreshSnapshot(id) {
    const d = DB.design(id); if (!d) return;
    try { DB.updateDesign(id, { image: await Board.snapshot(d) }, true); } catch (e) { console.warn('snapshot', e); }
  }
  function changeBoard(id, fn) {
    const d = DB.design(id); const board = (d.board || []).slice(); fn(board);
    DB.updateDesign(id, { board }); refreshSnapshot(id);
  }
  function bindDesign() {
    const id = route.id, d = DB.design(id);
    if (!d || !isMine(d)) return;
    const notes = $('#notesIn'), saved = $('#notesSaved');
    let t;
    if (notes) notes.addEventListener('input', () => {
      saved.textContent = 'Saving…'; clearTimeout(t);
      t = setTimeout(() => { DB.updateDesign(id, { notes: notes.value }, true); saved.textContent = 'Saved automatically'; }, 400);
    });
    const img = $('#imgIn');
    if (img) img.addEventListener('change', async () => {
      const f = img.files[0]; if (!f) return;
      try { const src = await Board.toJpeg(f, 900, 0.82); changeBoard(id, b => b.push({ type: 'image', src })); toast('Image added'); }
      catch (e) { toast("Couldn't read this image", 'err'); }
    });
  }

  /* ============================================================
     Public gallery: finished boards
     ============================================================ */
  function galleryView() {
    let ds = DB.all('designs').filter(d => d.status === S.FINISHED).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const counts = {}; ds.forEach(d => counts[d.style_id] = (counts[d.style_id] || 0) + 1);
    if (galleryFilter) ds = ds.filter(d => d.style_id === galleryFilter);
    return `${pageHead('Public gallery', 'Finished mood boards', 'Every board marked as finished. Tap the heart to save one to your favorites.')}
      <div class="chips filter">${[{ style_id: 0, name: 'All' }].concat(RD.STYLES).map(s =>
        `<button type="button" class="chip${galleryFilter === s.style_id ? ' on' : ''}" data-action="gfilter" data-id="${s.style_id}">${esc(s.name)}${s.style_id && counts[s.style_id] ? ` <small>${counts[s.style_id]}</small>` : ''}</button>`).join('')}</div>
      ${ds.length ? `<div class="grid designs gallery">${ds.map(designCard).join('')}</div>`
        : empty('gallery', galleryFilter ? 'No finished boards in this style yet' : 'The gallery is empty', 'Boards show up here once they are marked as finished.',
          `<a class="btn primary" href="#/">${ICON('plus', 16)} Start a mood board</a>`)}`;
  }

  function favoritesView(u) {
    const ds = DB.favoritesOf(u.user_id);
    return `${pageHead('My favorites', 'Saved mood boards', 'Boards you saved from your rooms and from the public gallery.')}
      ${ds.length ? `<div class="grid designs">${ds.map(designCard).join('')}</div>`
        : empty('heart', 'No saved boards yet', 'Tap the heart on a finished board and it will appear here.', `<a class="btn primary" href="#/gallery">${ICON('gallery', 16)} Go to the gallery</a>`)}`;
  }

  function stylesView() {
    const used = {}; DB.all('designs').forEach(d => used[d.style_id] = (used[d.style_id] || 0) + 1);
    return `${pageHead('The Styles table', 'Styles', 'A fixed table filled in advance. Each style has a name and a preview image.')}
      <div class="grid styles-grid">${RD.STYLES.map(s => `<article class="style-card">
        <div class="media"><img src="${s.preview_image}" alt="${esc(s.name)} style" loading="lazy" onerror="this.parentNode.classList.add('noimg')"></div>
        <div class="sc-body"><h2>${esc(s.name)}</h2><span class="muted small"><span class="mono">style_id ${s.style_id}</span> · ${plural(used[s.style_id] || 0, 'board', 'boards')}</span></div></article>`).join('')}</div>`;
  }

  function notFound(t, p) { return empty('alert', t, p, `<a class="btn" href="#/">${ICON('arrow', 16)} Back to my rooms</a>`); }

  /* ============================================================
     Actions
     ============================================================ */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    const id = Number(b.dataset.id), a = b.dataset.action, uid = Session.user().user_id;
    if (a === 'upload') openUpload();
    else if (a === 'pick') { pickedStyle = id; const y = scrollY; render(); scrollTo(0, y); }
    else if (a === 'gfilter') { galleryFilter = id; render(); }
    else if (a === 'create') {
      if (!pickedStyle) return;
      const d = DB.addDesign(id, pickedStyle); pickedStyle = null;
      refreshSnapshot(d.design_id);
      location.hash = `#/design/${d.design_id}`;
    }
    else if (a === 'add-color') { lastColor = $('#colorIn').value; changeBoard(route.id, bd => bd.push({ type: 'color', value: lastColor })); }
    else if (a === 'add-note') {
      const t = $('#noteIn').value.trim(); if (!t) { toast('Write a note first', 'err'); return; }
      changeBoard(route.id, bd => bd.push({ type: 'note', text: t }));
    }
    else if (a === 'rm-item') changeBoard(route.id, bd => bd.splice(Number(b.dataset.i), 1));
    else if (a === 'status') {
      DB.updateDesign(route.id, { status: b.dataset.v });
      toast(b.dataset.v === S.FINISHED ? 'Finished · now in the public gallery' : 'Back to draft · hidden from the gallery');
    }
    else if (a === 'fav') { e.preventDefault(); toast(DB.toggleFav(uid, id) ? 'Saved to favorites' : 'Removed from favorites'); }
    else if (a === 'del-design') {
      const d = DB.design(id);
      if (await Modal.confirm({ title: 'Delete this mood board?', text: "It will also be removed from favorites.", ok: 'Delete', danger: true })) {
        const rid = d.room_id; DB.deleteDesign(id); toast('Board deleted'); location.hash = `#/room/${rid}`;
      }
    }
    else if (a === 'del-room') {
      const n = DB.designsOfRoom(id).length;
      if (await Modal.confirm({ title: 'Delete this room?', text: n ? `Its ${plural(n, 'board', 'boards')} will be deleted too and removed from favorites.` : 'The original photo will be deleted.', ok: 'Delete', danger: true })) {
        DB.deleteRoom(id); toast('Room deleted'); location.hash = '#/';
      }
    }
  });

  /* ---------- start ---------- */
  (async function start() {
    await DB.init();
    if (!DB.user(Session.id)) Session.set(DB.all('users')[0].user_id);
    render();
    if (!DB.persistent) toast("This browser doesn't allow storage. Data will be lost on refresh.", 'err');
  })();
})();
