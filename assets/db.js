/* ============================================================
   RoomDesign – שכבת הנתונים
   האתר סטטי (GitHub Pages), אין שרת. הטבלאות נשמרות בדפדפן ב-IndexedDB,
   שמחזיק גם את התמונות (localStorage קטן מדי לתמונות).
   ============================================================ */
(function () {
  'use strict';
  const DB_NAME = 'roomdesign', STORE = 'state', KEY = 'db';
  const EMPTY = () => ({ users: [], rooms: [], designs: [], favorites: [], seq: { users: 0, rooms: 0, designs: 0 } });

  let idb = null, data = EMPTY(), saveTimer = null, persistent = true;

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(new Error('no indexedDB'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  const idbGet = () => new Promise((res, rej) => {
    const r = idb.transaction(STORE).objectStore(STORE).get(KEY);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const idbPut = val => new Promise((res, rej) => {
    const tx = idb.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(val, KEY);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });

  function scheduleSave() {
    if (!persistent) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => idbPut(data).catch(e => {
      console.error('save failed', e);
      window.dispatchEvent(new CustomEvent('rd:save-error'));
    }), 150);
  }

  const now = () => new Date().toISOString();
  const emit = () => window.dispatchEvent(new CustomEvent('rd:change'));

  const DB = {
    get persistent() { return persistent; },

    async init() {
      try {
        idb = await openIdb();
        const saved = await idbGet();
        if (saved && saved.users) data = Object.assign(EMPTY(), saved);
      } catch (e) {
        console.warn('IndexedDB unavailable – data kept in memory only', e);
        persistent = false;
      }
      // Styles היא טבלה קבועה: נטענת תמיד מהקוד ולא נשמרת כנתוני משתמש
      data.styles = RD.STYLES;
    },

    /* ---------- קריאה ---------- */
    all: t => data[t],
    user: id => data.users.find(u => u.user_id === id),
    room: id => data.rooms.find(r => r.room_id === id),
    style: id => data.styles.find(s => s.style_id === id),
    design: id => data.designs.find(d => d.design_id === id),
    roomsOf: uid => data.rooms.filter(r => r.user_id === uid).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    designsOfRoom: rid => data.designs.filter(d => d.room_id === rid).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    designsOfUser: uid => {
      const mine = new Set(data.rooms.filter(r => r.user_id === uid).map(r => r.room_id));
      return data.designs.filter(d => mine.has(d.room_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    ownerOf(design) { const r = DB.room(design.room_id); return r ? DB.user(r.user_id) : null; },
    isFav: (uid, did) => data.favorites.some(f => f.user_id === uid && f.design_id === did),
    favCount: did => data.favorites.filter(f => f.design_id === did).length,
    favoritesOf: uid => data.favorites.filter(f => f.user_id === uid)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(f => DB.design(f.design_id)).filter(Boolean),

    /* ---------- Users ---------- */
    async hash(email, password) {
      const buf = new TextEncoder().encode(email.toLowerCase() + '::' + password);
      if (window.crypto && crypto.subtle) {
        const h = await crypto.subtle.digest('SHA-256', buf);
        return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
      }
      let x = 0; for (const b of buf) x = (x * 31 + b) >>> 0; return 'h' + x.toString(16);
    },
    async register(full_name, email, password) {
      email = email.trim().toLowerCase();
      if (data.users.some(u => u.email === email)) throw new Error('כבר קיים משתמש עם האימייל הזה');
      const user = { user_id: ++data.seq.users, full_name: full_name.trim(), email,
        password_hash: await DB.hash(email, password), created_at: now() };
      data.users.push(user); scheduleSave(); emit();
      return user;
    },
    async login(email, password) {
      email = email.trim().toLowerCase();
      const u = data.users.find(x => x.email === email);
      if (!u || u.password_hash !== await DB.hash(email, password)) throw new Error('האימייל או הסיסמה שגויים');
      return u;
    },

    /* ---------- Rooms ---------- */
    addRoom(user_id, room_type, image) {
      const room = { room_id: ++data.seq.rooms, user_id, room_type, image, created_at: now() };
      data.rooms.push(room); scheduleSave(); emit();
      return room;
    },
    /* מחיקת חדר מוחקת גם את ההדמיות שלו ואת השמירות שלהן במועדפים (שלמות התייחסות) */
    deleteRoom(room_id) {
      const dids = new Set(data.designs.filter(d => d.room_id === room_id).map(d => d.design_id));
      data.favorites = data.favorites.filter(f => !dids.has(f.design_id));
      data.designs = data.designs.filter(d => d.room_id !== room_id);
      data.rooms = data.rooms.filter(r => r.room_id !== room_id);
      scheduleSave(); emit();
    },

    /* ---------- Designs ---------- */
    addDesign(room_id, style_id) {
      const room = DB.room(room_id), style = DB.style(style_id);
      const design = { design_id: ++data.seq.designs, room_id, style_id,
        status: RD.STATUS.PENDING, final_prompt: RD.buildPrompt(room.room_type, style),
        image: null, created_at: now() };
      data.designs.push(design); scheduleSave(); emit();
      return design;
    },
    updateDesign(design_id, patch) {
      const d = DB.design(design_id); if (!d) return;
      Object.assign(d, patch); scheduleSave(); emit();
    },
    deleteDesign(design_id) {
      data.favorites = data.favorites.filter(f => f.design_id !== design_id);
      data.designs = data.designs.filter(d => d.design_id !== design_id);
      scheduleSave(); emit();
    },

    /* ---------- Favorites (רבים-לרבים) ---------- */
    toggleFav(user_id, design_id) {
      const i = data.favorites.findIndex(f => f.user_id === user_id && f.design_id === design_id);
      if (i >= 0) data.favorites.splice(i, 1);
      else data.favorites.push({ user_id, design_id, created_at: now() });
      scheduleSave(); emit();
      return i < 0;
    }
  };

  window.DB = DB;
})();
