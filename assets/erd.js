/* ============================================================
   RoomDesign – ERD page (Chen notation)
   rectangle = entity, diamond = relationship, ellipse = attribute, underline = primary key
   (min,max) is shown "look-across": next to each entity – how many of its instances
   relate to one instance of the entity on the other side
   ============================================================ */
(async function () {
  'use strict';
  await DB.init();
  if (!DB.user(Session.id)) Session.set(DB.all('users')[0].user_id);
  renderTopbar('erd');
  window.addEventListener('rd:user', () => { renderTopbar('erd'); toast(`Viewing as ${Session.user().full_name}`); });

  const S = RD.SCHEMA;
  const ent = k => S.entities.find(e => e.key === k);
  const $ = id => document.getElementById(id);

  /* ---------- layout ---------- */
  const W = 1340, H = 770, EW = 140, EH = 54, DW = 70, DH = 36;
  const L = {
    users:   { x: 1090, y: 380, attrs: { user_id: [1228, 292], full_name: [1252, 380], email: [1225, 466], created_at: [1080, 262] } },
    rooms:   { x: 660,  y: 180, attrs: { room_id: [515, 92], room_type: [660, 62], image: [808, 92], created_at: [478, 190] } },
    designs: { x: 660,  y: 560, attrs: { design_id: [462, 642], status: [548, 708], final_prompt: [700, 728], image: [848, 700], created_at: [905, 628] } },
    styles:  { x: 210,  y: 560, attrs: { style_id: [92, 468], name: [238, 440], preview_image: [104, 668], ai_prompt: [270, 680] } }
  };
  const R = {
    r_uploads:  { x: 875, y: 280 },
    r_saves:    { x: 875, y: 470, attrs: { created_at: [1010, 548] } },
    r_produces: { x: 660, y: 370 },
    r_applies:  { x: 435, y: 560 }
  };
  const C = { entF: '#F6E9E1', entS: '#B5735A', relF: '#E9ECE2', relS: '#67735A', atF: '#FFFDF9', atS: '#A99C8C', star: '#B5735A' };
  const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const rx = t => Math.max(44, t.length * 4.3 + 20);
  const P = { lines: [], attrs: [], labels: [], shapes: [] };

  const badge = (x, y, t) => `<text class="mm" x="${x}" y="${y + 5}" text-anchor="middle">${t}</text>`;
  function cardLabel(ex, ey, tx, ty, text) {
    const dx = tx - ex, dy = ty - ey, len = Math.hypot(dx, dy) || 1;
    const tEdge = Math.min(Math.abs((EW / 2) / (dx || 1e-9)), Math.abs((EH / 2) / (dy || 1e-9)));
    const t = Math.min(tEdge + 30 / len, 0.5);
    const px = ex + dx * t, py = ey + dy * t, nx = -dy / len, ny = dx / len;
    return badge(px + nx * 22, py + ny * 22, text);
  }
  function attr(owner, cx, cy, ax, ay, f, pk) {
    P.lines.push(`<line class="ln attr-ln" data-n="A:${owner}" x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}"/>`);
    P.attrs.push(`<g class="attr${pk ? ' pk' : ''}${f.star ? ' star' : ''}" data-n="A:${owner}">
      <ellipse cx="${ax}" cy="${ay}" rx="${rx(f.label)}" ry="21" fill="${C.atF}" stroke="${f.star ? C.star : C.atS}"/>
      <text x="${ax}" y="${ay + 4.5}" text-anchor="middle" font-family="${MONO}">${esc(f.label)}</text>
      <title>${esc(f.key)}${pk ? ' – primary key' : ''}</title></g>`);
  }

  // entities + attributes (foreign keys are not attributes in the conceptual model – relationships represent them)
  Object.keys(L).forEach(k => {
    const e = ent(k), p = L[k];
    e.fields.filter(f => !f.ref).forEach(f => {
      const pos = p.attrs[f.key]; if (pos) attr(k, p.x, p.y, pos[0], pos[1], f, e.pk.includes(f.key));
    });
    P.shapes.push(`<g class="ent clickable" data-n="E:${k}" data-sel="E:${k}">
      <rect x="${p.x - EW / 2}" y="${p.y - EH / 2}" width="${EW}" height="${EH}" rx="4" fill="${C.entF}" stroke="${C.entS}"/>
      <text x="${p.x}" y="${p.y - 1}" text-anchor="middle" fill="#2E2A26">${esc(e.single)}</text>
      <text x="${p.x}" y="${p.y + 16}" text-anchor="middle" font-size="11" font-weight="500" fill="#8C8279" font-family="${MONO}">${e.label}</text>
      <title>${esc(e.single)} (${e.label}) – ${esc(e.desc)}</title></g>`);
  });

  // relationships
  S.relations.forEach(r => {
    const p = R[r.key], n = `R:${r.key}`, A = L[r.a], B = L[r.b];
    P.lines.push(`<line class="ln" data-n="E:${r.a} ${n}" x1="${A.x}" y1="${A.y}" x2="${p.x}" y2="${p.y}"/>`);
    P.lines.push(`<line class="ln" data-n="E:${r.b} ${n}" x1="${B.x}" y1="${B.y}" x2="${p.x}" y2="${p.y}"/>`);
    P.labels.push(`<g data-n="E:${r.a} ${n}">${cardLabel(A.x, A.y, p.x, p.y, r.pB)}</g>`);
    P.labels.push(`<g data-n="E:${r.b} ${n}">${cardLabel(B.x, B.y, p.x, p.y, r.pA)}</g>`);
    (r.attrs || []).forEach(f => { const pos = p.attrs[f.key]; attr('r' + r.key, p.x, p.y, pos[0], pos[1], f, false); });
    P.shapes.push(`<g class="rel clickable" data-n="${n}" data-sel="${n}">
      <polygon points="${p.x},${p.y - DH} ${p.x + DW},${p.y} ${p.x},${p.y + DH} ${p.x - DW},${p.y}" fill="${C.relF}" stroke="${C.relS}"/>
      <text x="${p.x}" y="${p.y + 5}" text-anchor="middle" fill="#4F5944">${esc(r.label)}</text>
      <title>${esc(r.text)} (${r.card})</title></g>`);
    if (r.card === 'N:M') P.shapes.push(`<text data-n="${n}" x="${p.x}" y="${p.y + DH + 17}" text-anchor="middle" font-size="11.5" fill="#8C8279" font-family="${MONO}">Favorites</text>`);
  });

  const canvas = $('canvas');
  canvas.innerHTML = `<svg id="erd" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Inter, Arial, sans-serif" role="img" aria-label="Entity-relationship diagram: User, Room, Style, Design">
    ${P.lines.join('')}${P.attrs.join('')}${P.shapes.join('')}${P.labels.join('')}</svg>`;
  const svgEl = $('erd');

  /* ---------- legend ---------- */
  $('legend').innerHTML = `
    <span class="item"><svg width="40" height="24"><rect x="1.5" y="2" width="37" height="20" rx="3" fill="${C.entF}" stroke="${C.entS}" stroke-width="2"/></svg>Entity</span>
    <span class="item"><svg width="40" height="26"><polygon points="20,2 38,13 20,24 2,13" fill="${C.relF}" stroke="${C.relS}" stroke-width="2"/></svg>Relationship</span>
    <span class="item"><svg width="44" height="24"><ellipse cx="22" cy="12" rx="20" ry="10" fill="${C.atF}" stroke="${C.atS}" stroke-width="1.6"/></svg>Attribute</span>
    <span class="item"><svg width="44" height="24"><ellipse cx="22" cy="12" rx="20" ry="10" fill="${C.atF}" stroke="${C.atS}" stroke-width="1.6"/><text x="22" y="15.5" text-anchor="middle" font-size="9.5" font-weight="700" text-decoration="underline">id</text></svg>Primary key</span>
    <span class="item"><b class="card-type mm-c">(min,max)</b> next to an entity: how many of its instances relate to one instance on the other side, e.g. <b class="card-type mm-c">(0,N)</b> next to Room = a user uploads 0 to N rooms</span>`;

  /* ---------- highlight ---------- */
  const info = $('selInfo'), clearBtn = $('clearSel'), DEFAULT_INFO = info.textContent;
  function select(id) {
    svgEl.querySelectorAll('.dim').forEach(x => x.classList.remove('dim'));
    if (!id) { svgEl.classList.remove('focus'); info.textContent = DEFAULT_INFO; clearBtn.hidden = true; return; }
    const active = new Set([id]);
    const [kind, key] = id.split(':');
    if (kind === 'E') {
      active.add('A:' + key);
      const rels = S.relations.filter(r => r.a === key || r.b === key);
      rels.forEach(r => ['R:' + r.key, 'E:' + r.a, 'E:' + r.b, 'A:' + r.a, 'A:' + r.b, 'A:r' + r.key].forEach(t => active.add(t)));
      info.innerHTML = `<b style="color:var(--ink)">${esc(ent(key).single)}</b> · ${rels.map(r => `${esc(r.label)} <span class="card-type">${r.card}</span>`).join(' · ')}`;
    } else {
      const r = S.relations.find(x => x.key === key);
      ['E:' + r.a, 'E:' + r.b, 'A:' + r.a, 'A:' + r.b, 'A:r' + r.key].forEach(t => active.add(t));
      info.innerHTML = `<b style="color:var(--ink)">${esc(r.label)}</b> · ${esc(r.text)} <span class="card-type">${r.card}</span>`;
    }
    svgEl.classList.add('focus'); clearBtn.hidden = false;
    svgEl.querySelectorAll('[data-n]').forEach(el => el.classList.toggle('dim', !el.dataset.n.split(' ').every(t => active.has(t))));
  }
  svgEl.addEventListener('click', ev => { const g = ev.target.closest('[data-sel]'); select(g ? g.dataset.sel : null); });
  clearBtn.addEventListener('click', () => select(null));

  /* ---------- fit to width ---------- */
  const fit = () => { const s = Math.max(0.55, Math.min(1, (canvas.clientWidth - 2) / W)); svgEl.setAttribute('width', W * s); svgEl.setAttribute('height', H * s); };
  fit(); window.addEventListener('resize', fit);
  const tBtn = $('toggleAttrs');
  const setT = off => { tBtn.textContent = off ? 'Show attributes' : 'Hide attributes'; };
  setT(false);
  tBtn.addEventListener('click', () => setT(svgEl.classList.toggle('no-attrs')));

  /* ---------- download (SVG / PNG) ---------- */
  const EXPORT_CSS = `.ent rect,.rel polygon{stroke-width:2}.ent text{font-weight:600;font-size:17px}.rel text{font-size:15px;font-weight:600}
    .attr ellipse{stroke-width:1.5}.attr.star ellipse{stroke-width:2.4}.attr text{font-size:13px;fill:#33402A}.attr.pk text{text-decoration:underline;font-weight:700;fill:#2E2A26}
    .ln{stroke:#6B635B;stroke-width:2;fill:none}.ln.attr-ln{stroke:#C3B8AA;stroke-width:1.3}
    .mm{font-size:15px;font-weight:700;fill:#9A3F2E;paint-order:stroke;stroke:#fff;stroke-width:5px;stroke-linejoin:round}text{font-family:Inter,Arial,sans-serif}`;
  function exportSvg() {
    const c = svgEl.cloneNode(true);
    c.classList.remove('focus', 'no-attrs'); c.querySelectorAll('.dim').forEach(x => x.classList.remove('dim'));
    c.querySelectorAll('title').forEach(t => t.remove());
    c.setAttribute('width', W); c.setAttribute('height', H);
    c.insertAdjacentHTML('afterbegin', `<style>${EXPORT_CSS}</style><rect width="${W}" height="${H}" fill="#fff"/>`);
    return new XMLSerializer().serializeToString(c);
  }
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const dl = ICON('upload', 15, 'style="transform:rotate(180deg)"');
  $('dlSvg').innerHTML = `${dl} SVG`;
  $('dlPng').innerHTML = `${dl} PNG`;
  $('dlSvg').addEventListener('click', () => download(new Blob([exportSvg()], { type: 'image/svg+xml' }), 'roomdesign-erd.svg'));
  $('dlPng').addEventListener('click', () => {
    const img = new Image(), k = 2;
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k;
      const g = cv.getContext('2d'); g.scale(k, k); g.drawImage(img, 0, 0, W, H);
      cv.toBlob(b => download(b, 'roomdesign-erd.png'), 'image/png');
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(exportSvg());
  });

  /* ---------- relationships table ---------- */
  const chip = k => { const e = ent(k); return `<span class="ent-chip" style="--c:${e.color}">${esc(e.single)}</span>`; };
  $('relCount').textContent = `${S.relations.length} relationships`;
  $('relTable').innerHTML = `
    <thead><tr><th>Relationship</th><th>Entities</th><th>Type</th><th>(min,max)</th><th>Implemented as</th></tr></thead>
    <tbody>${S.relations.map(r => `<tr>
      <td><b>${esc(r.label)}</b><div class="muted" style="font-size:13px;margin-top:2px">${esc(r.text)}</div></td>
      <td><span style="display:inline-flex;gap:6px;flex-wrap:wrap">${chip(r.a)}${chip(r.b)}</span></td>
      <td><span class="card-type">${r.card}</span></td>
      <td style="min-width:280px"><div>next to ${esc(ent(r.b).single)} <span class="card-type mm-c">${r.pA}</span> ${esc(r.part[0])}</div>
        <div style="margin-top:6px">next to ${esc(ent(r.a).single)} <span class="card-type mm-c">${r.pB}</span> ${esc(r.part[1])}</div></td>
      <td class="muted">${esc(r.impl)}</td></tr>`).join('')}</tbody>`;

  /* ---------- relational schema ---------- */
  $('schemaGrid').innerHTML = S.entities.map(e => `
    <div class="schema-tbl" style="--c:${e.color}">
      <div class="h"><b>${esc(e.label)}</b><small>${esc(e.desc.split('.')[0])}</small></div>
      <ul>${e.fields.map(f => {
        const pk = e.pk.includes(f.key);
        return `<li>${pk ? '<span class="key-ic pk">PK</span>' : ''}${f.ref ? '<span class="key-ic fk">FK</span>' : ''}
          <code class="${pk ? 'pkc' : ''}">${f.key}</code>${f.ref ? `<span class="ref">→ ${ent(f.ref).label}</span>` : ''}</li>`;
      }).join('')}</ul></div>`).join('');
})();
