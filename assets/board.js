/* ============================================================
   RoomDesign – mood board helpers
   - toJpeg: resize + compress an uploaded image
   - snapshot: draws a design's board into one image (Designs.image),
     used as the thumbnail in lists and in the public gallery
   Board items (Designs.board): { type: 'color', value } · { type: 'image', src } · { type: 'note', text }
   ============================================================ */
(function () {
  'use strict';

  function load(src) {
    return new Promise((res, rej) => {
      const i = new Image();
      if (/^https?:/.test(src)) i.crossOrigin = 'anonymous';   // keeps the canvas exportable
      i.onload = () => res(i); i.onerror = rej; i.src = src;
    });
  }

  async function toJpeg(blob, max, quality) {
    const url = URL.createObjectURL(blob);
    try {
      const im = await load(url);
      const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality);
    } finally { URL.revokeObjectURL(url); }
  }

  /* draw an image into a box with object-fit: cover and rounded corners */
  function cover(g, im, x, y, w, h, r) {
    const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
    const sw = w / k, sh = h / k, sx = (im.naturalWidth - sw) / 2, sy = (im.naturalHeight - sh) / 2;
    g.save(); roundRect(g, x, y, w, h, r); g.clip(); g.drawImage(im, sx, sy, sw, sh, x, y, w, h); g.restore();
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  /* 1200×900 collage: room photo, style preview, first inspiration image, color strip, first note */
  async function snapshot(design) {
    const room = DB.room(design.room_id), style = DB.style(design.style_id);
    const items = design.board || [];
    const colors = items.filter(i => i.type === 'color').map(i => i.value);
    const images = items.filter(i => i.type === 'image');
    const note = items.find(i => i.type === 'note');
    const c = document.createElement('canvas'); c.width = 1200; c.height = 900;
    const g = c.getContext('2d');
    g.fillStyle = '#F3EDE3'; g.fillRect(0, 0, 1200, 900);
    const P = 28, R = 18;
    try { cover(g, await load(room.image), P, P, 740, 600, R); } catch (e) {}
    const side = await (images[0] ? load(images[0].src) : load(style.preview_image).catch(() => null)).catch(() => null);
    const second = images[1] ? await load(images[1].src).catch(() => null) : (images[0] ? await load(style.preview_image).catch(() => null) : null);
    const X = P + 740 + 20, SW = 1200 - X - P;
    if (side) cover(g, side, X, P, SW, second ? 290 : 600, R);
    if (second) cover(g, second, X, P + 310, SW, 290, R);
    // color strip
    const y = P + 600 + 20, h = 900 - y - P;
    const list = colors.length ? colors : ['#FFFDF9'];
    const stripW = note ? 740 : 1200 - 2 * P, sw = stripW / list.length;
    g.save(); roundRect(g, P, y, stripW, h, R); g.clip();
    list.forEach((col, i) => { g.fillStyle = col; g.fillRect(P + i * sw, y, Math.ceil(sw) + 1, h); });
    g.restore();
    if (!colors.length) { g.fillStyle = '#8C8279'; g.font = '500 30px Georgia, serif'; g.fillText(style.name, P + 30, y + h / 2 + 10); }
    if (note) {
      const nx = X, nw = SW;
      g.fillStyle = '#FFFDF9'; roundRect(g, nx, y, nw, h, R); g.fill();
      g.fillStyle = '#2E2A26'; g.font = 'italic 26px Georgia, serif';
      wrap(g, note.text, nx + 24, y + 48, nw - 48, 34, 6);
    }
    return c.toDataURL('image/jpeg', 0.82);
  }
  function wrap(g, text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(/\s+/); let line = '', n = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) {
        g.fillText(n === maxLines - 1 ? line + '…' : line, x, y + n * lh); n++; line = w;
        if (n >= maxLines) return;
      } else line = t;
    }
    if (line) g.fillText(line, x, y + n * lh);
  }

  window.Board = { toJpeg, snapshot };
})();
