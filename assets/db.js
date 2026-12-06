/* ============================================================
   RoomDesign – data layer
   The site is static (GitHub Pages) with no server. The tables are stored in the
   browser in IndexedDB, which also holds the images (localStorage is too small for them).
   ============================================================ */
(function () {
  'use strict';
  const DB_NAME = 'roomdesign-boards', STORE = 'state', KEY = 'db';
  const EMPTY = () => ({ users: [], rooms: [], designs: [], favorites: [], seq: { users: 0, rooms: 0, designs: 0 } });

  let idb = null, data = EMPTY(), persistent = true, saving = Promise.resolve();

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

  /* every change is written right away; writes are chained so they never overlap */
  function scheduleSave() {
    if (!persistent) return;
    saving = saving.then(() => idbPut(data)).catch(e => {
      console.error('save failed', e);
      window.dispatchEvent(new CustomEvent('rd:save-error'));
    });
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
      try { indexedDB.deleteDatabase('roomdesign'); indexedDB.deleteDatabase('roomdesign-en'); } catch (e) {}   // earlier versions
      // No sign-up: the Users table starts with demo users
      if (!data.users.length) {
        const t = now();
        data.users = RD.SEED_USERS.map(u => Object.assign({ created_at: t }, u));
        data.seq.users = data.users.length;
        scheduleSave();
      }
      // Styles is a fixed table: always loaded from code, not stored as user data
      data.styles = RD.STYLES;
    },

    /* ---------- read ---------- */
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

    /* ---------- Rooms ---------- */
    addRoom(user_id, room_type, image) {
      const room = { room_id: ++data.seq.rooms, user_id, room_type, image, created_at: now() };
      data.rooms.push(room); scheduleSave(); emit();
      return room;
    },
    /* Deleting a room also deletes its designs and their favorites (referential integrity) */
    deleteRoom(room_id) {
      const dids = new Set(data.designs.filter(d => d.room_id === room_id).map(d => d.design_id));
      data.favorites = data.favorites.filter(f => !dids.has(f.design_id));
      data.designs = data.designs.filter(d => d.room_id !== room_id);
      data.rooms = data.rooms.filter(r => r.room_id !== room_id);
      scheduleSave(); emit();
    },

    /* ---------- Designs ---------- */
    addDesign(room_id, style_id) {
            const design = { design_id: ++data.seq.designs, room_id, style_id,
        status: RD.STATUS.DRAFT, notes: '', board: [], image: null, created_at: now() };
      data.designs.push(design); scheduleSave(); emit();
      return design;
    },
    /* silent: save without re-rendering the page (used while the user is typing) */
    updateDesign(design_id, patch, silent) {
      const d = DB.design(design_id); if (!d) return;
      Object.assign(d, patch); scheduleSave(); if (!silent) emit();
    },
    deleteDesign(design_id) {
      data.favorites = data.favorites.filter(f => f.design_id !== design_id);
      data.designs = data.designs.filter(d => d.design_id !== design_id);
      scheduleSave(); emit();
    },

    /* ---------- Favorites (many-to-many) ---------- */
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
