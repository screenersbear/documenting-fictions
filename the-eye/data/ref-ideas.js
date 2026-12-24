// Ref's Ideas (Starky, 10 Dec), read from Ref's own database, 'ref-notebook',
// on the same website, the way data/rounds-photos.js reads Rounds: only
// read, and never made (a phone that has never opened Ref has nothing here,
// and nothing is left behind). The ideas to show (components/idea-shots.js),
// each with the Ref tags its photos are filed under (for components/idea-fit.js),
// and their photos as data addresses: the small ones for the sheets, the
// big ones for the mood board.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addRefIdeas = function addRefIdeas(ed) {
  Object.assign(ed, { refIdeas, refIdeaRecords, refIdeaPictures });

  function openRef() {
    return new Promise((done) => {
      let req;
      try { req = indexedDB.open('ref-notebook'); } catch { done(null); return; }
      // No Ref here yet: not made by us.
      req.onupgradeneeded = () => { try { req.transaction.abort(); } catch { /* already gone */ } };
      req.onerror = () => done(null);
      req.onblocked = () => done(null);
      req.onsuccess = () => done(req.result);
    });
  }

  const read = (db, store, how) => new Promise((done) => {
    try {
      const r = how(db.transaction(store).objectStore(store));
      r.onsuccess = () => done(r.result);
      r.onerror = () => done(undefined);
    } catch { done(undefined); }
  });

  const toDataUrl = blob => new Promise((done) => {
    const fr = new FileReader();
    fr.onload = () => done(typeof fr.result === 'string' ? fr.result : '');
    fr.onerror = () => done('');
    fr.readAsDataURL(blob);
  });

  // The names of the Ref tags (its folders) these photos are filed under, each once.
  async function tagNames(db, photoIds, folders) {
    const out = [];
    if (!db.objectStoreNames.contains('photos')) return out;
    for (const id of photoIds) {
      const p = await read(db, 'photos', s => s.get(id));
      for (const f of (p && Array.isArray(p.folderIds) ? p.folderIds : [])) {
        const n = folders.get(f);
        if (n && !out.includes(n)) out.push(n);
      }
    }
    return out;
  }

  // The ideas to show, newest first, with their tags; [] when Ref has none here.
  async function refIdeas() {
    const db = await openRef();
    if (!db) return [];
    try {
      if (!db.objectStoreNames.contains('ideas')) return [];
      const shown = ed.ideasToShow(await read(db, 'ideas', s => s.getAll()));
      const all = db.objectStoreNames.contains('folders') ? await read(db, 'folders', s => s.getAll()) : [];
      const folders = new Map((Array.isArray(all) ? all : []).filter(f => f && f.id && typeof f.name === 'string').map(f => [f.id, f.name.trim()]));
      for (const idea of shown) idea.tags = await tagNames(db, idea.photoIds, folders);
      return shown;
    } finally {
      db.close();
    }
  }

  // Every idea as Ref keeps it (data/idea-shoots-in.js); [] when there are none.
  async function refIdeaRecords() {
    const db = await openRef();
    if (!db) return [];
    try {
      return db.objectStoreNames.contains('ideas') ? (await read(db, 'ideas', s => s.getAll())) || [] : [];
    } finally {
      db.close();
    }
  }

  // Map photo id -> data address of the small picture, for the ones Ref has;
  // big: the big picture instead, as a Blob (made smaller for the board).
  async function refIdeaPictures(ids, big = false) {
    const out = new Map();
    const store = big ? 'files' : 'thumbs';
    const db = await openRef();
    if (!db) return out;
    try {
      if (!db.objectStoreNames.contains(store)) return out;
      for (const id of ids) {
        const rec = await read(db, store, s => s.get(id));
        const bytes = rec && (big ? rec.full : rec.bytes);
        if (!bytes) continue;
        const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: 'image/jpeg' });
        const v = big ? blob : await toDataUrl(blob);
        if (v) out.set(id, v);
      }
      return out;
    } finally {
      db.close();
    }
  }
};
