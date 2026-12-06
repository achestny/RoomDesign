/* ============================================================
   RoomDesign – shared shell: icons, top bar, toasts, dialogs
   ============================================================ */
(function () {
  'use strict';
  const P = {
    rooms: '<path d="M3 10.5 12 4l9 6.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>',
    gallery: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
    heart: '<path d="M12 20s-7.5-4.6-9.2-9.3C1.6 7.4 3.8 4.5 7 4.5c2 0 3.3 1.1 5 3 1.7-1.9 3-3 5-3 3.2 0 5.4 2.9 4.2 6.2C19.5 15.4 12 20 12 20Z"/>',
    styles: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.5-1.2-1.8-1.2-3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3Z"/><circle cx="7.5" cy="11" r="1.1"/><circle cx="10" cy="7" r="1.1"/><circle cx="15" cy="7.2" r="1.1"/>',
    erd: '<rect x="3" y="4" width="7" height="5" rx="1"/><rect x="14" y="15" width="7" height="5" rx="1"/><path d="M6.5 9v4.5h11V15"/><path d="m17.5 6.5 2-2 2 2-2 2Z" transform="translate(-3 0)"/>',
    upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7 7.5 20h9l1-13"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    spark: '<path d="M12 3c.6 4.4 2.6 6.4 7 7-4.4.6-6.4 2.6-7 7-.6-4.4-2.6-6.4-7-7 4.4-.6 6.4-2.6 7-7Z"/><path d="M19 15.5c.2 1.6 1 2.3 2.5 2.5-1.5.2-2.3 1-2.5 2.5-.2-1.5-1-2.3-2.5-2.5 1.5-.2 2.3-.9 2.5-2.5Z"/>',
    back: '<path d="m9 6 6 6-6 6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9"/><path d="m17 6 3 3"/><path d="m14.5 8.5 2 2"/>',
    alert: '<path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4.5"/><path d="M12 17.3v.2"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10.5" r="1.6"/><path d="m21 16-4.5-4.5L8 19"/>',
    arrow: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    user: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.3-3.6 4.2-5.4 7.5-5.4s6.2 1.8 7.5 5.4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    chevron: '<path d="m7 10 5 5 5-5"/>'
  };
  window.ICON = (name, size = 18, extra = '') =>
    `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[name] || ''}</svg>`;

  window.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  window.fmtDate = (iso, withTime) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) +
      (withTime ? ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
  };

  /* ---------- current user (no sign-up: chosen from the demo users) ---------- */
  const SESSION = 'rd.session';
  window.Session = {
    get id() { try { return Number(localStorage.getItem(SESSION)) || null; } catch (e) { return null; } },
    set(id) { try { id ? localStorage.setItem(SESSION, id) : localStorage.removeItem(SESSION); } catch (e) {} },
    user() { return (this.id && DB.user(this.id)) || DB.all('users')[0] || null; }
  };

  /* ---------- top bar ---------- */
  const NAV = [
    { key: 'rooms', href: 'index.html#/', label: 'My rooms', icon: 'rooms' },
    { key: 'gallery', href: 'index.html#/gallery', label: 'Gallery', icon: 'gallery' },
    { key: 'favorites', href: 'index.html#/favorites', label: 'Favorites', icon: 'heart' },
    { key: 'styles', href: 'index.html#/styles', label: 'Styles', icon: 'styles' },
    { key: 'erd', href: 'erd.html', label: 'Data model', icon: 'erd' }
  ];
  const initials = n => n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  window.renderTopbar = function (active) {
    const u = Session.user();
    const el = document.getElementById('topbar');
    el.innerHTML = `<div class="tb-inner">
      <a class="brand" href="index.html#/" aria-label="RoomDesign home">
        <span class="brand-mark">${brandMark()}</span>
        <span class="brand-word">Room<em>Design</em></span>
      </a>
      <nav class="nav" aria-label="Main">${NAV.map(n =>
        `<a href="${n.href}" class="${n.key === active ? 'on' : ''}"${n.key === active ? ' aria-current="page"' : ''}>${ICON(n.icon, 17)}<span>${n.label}</span></a>`).join('')}</nav>
      <div class="tb-end">
        <button class="icon-btn" type="button" data-action="ai-settings" title="AI settings" aria-label="AI settings">${ICON('key', 18)}</button>
        ${u ? `<details class="who-menu"><summary class="who" title="Switch user"><span class="avatar">${esc(initials(u.full_name))}</span><span class="who-name">${esc(u.full_name)}</span>${ICON('chevron', 15)}</summary>
          <div class="who-pop"><div class="who-head">Viewing as</div>${DB.all('users').map(x =>
            `<button type="button" class="who-item${x.user_id === u.user_id ? ' on' : ''}" data-action="switch-user" data-id="${x.user_id}">
              <span class="avatar sm">${esc(initials(x.full_name))}</span><span><b>${esc(x.full_name)}</b><small>${esc(x.email)}</small></span>${x.user_id === u.user_id ? ICON('check', 16) : ''}</button>`).join('')}
            <p class="who-note">Demo users from the Users table. Switch to see the gallery and favorites from another user's side.</p></div></details>` : ''}
      </div></div>`;
  };
  document.addEventListener('click', e => {
    const m = document.querySelector('.who-menu[open]');
    if (m && !m.contains(e.target)) m.removeAttribute('open');
    const b = e.target.closest('[data-action="switch-user"]');
    if (b) { Session.set(Number(b.dataset.id)); window.dispatchEvent(new CustomEvent('rd:user')); }
  });
  function brandMark() {
    return `<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="9" fill="#B5735A"/>
      <path d="M8.5 21.5v-6.2c0-1.1.9-2 2-2h11c1.1 0 2 .9 2 2v6.2" fill="none" stroke="#FFFDF9" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M7 21.5h18M10.5 13.3v-2.6c0-1 .8-1.8 1.8-1.8h7.4c1 0 1.8.8 1.8 1.8v2.6" fill="none" stroke="#FFFDF9" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="24.5" cy="7.5" r="2.2" fill="#E9D9B8"/></svg>`;
  }

  /* ---------- toast ---------- */
  let toastT;
  window.toast = function (msg, kind) {
    const t = document.getElementById('toast'); if (!t) return;
    t.innerHTML = `${ICON(kind === 'err' ? 'alert' : 'check', 17)}<span>${esc(msg)}</span>`;
    t.className = 'toast show' + (kind === 'err' ? ' err' : '');
    clearTimeout(toastT); toastT = setTimeout(() => t.className = 'toast', 2800);
  };

  /* ---------- dialog ---------- */
  window.Modal = {
    open(html, { wide } = {}) {
      const d = document.getElementById('dlg');
      d.className = 'dlg' + (wide ? ' wide' : '');
      d.innerHTML = `<button class="icon-btn dlg-x" type="button" data-action="close-dlg" aria-label="Close">${ICON('x', 18)}</button>${html}`;
      if (!d.open) d.showModal();
      return d;
    },
    close() { const d = document.getElementById('dlg'); if (d && d.open) d.close(); },
    confirm({ title, text, ok = 'OK', danger }) {
      return new Promise(resolve => {
        const d = Modal.open(`<div class="dlg-body"><h3 class="dlg-title">${esc(title)}</h3><p class="muted">${esc(text)}</p></div>
          <div class="dlg-foot"><button class="btn ${danger ? 'danger' : 'primary'}" type="button" data-c="1">${esc(ok)}</button>
          <button class="btn ghost" type="button" data-c="0">Cancel</button></div>`);
        const done = v => { d.removeEventListener('close', onClose); Modal.close(); resolve(v); };
        const onClose = () => resolve(false);
        d.addEventListener('close', onClose, { once: true });
        d.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => done(b.dataset.c === '1')));
      });
    }
  };
  document.addEventListener('click', e => {
    if (e.target.closest('[data-action="close-dlg"]')) Modal.close();
    const d = document.getElementById('dlg');
    if (d && e.target === d) Modal.close();          // click on the backdrop
  });
})();
