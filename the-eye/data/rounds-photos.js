// A talent's photo from Rounds: the profile picture added for them there
// (components/rounds-match.js says who they are). Rounds keeps its people
// and their photos in its own database, 'rounds', on the same website; this
// only reads it, and never makes it: on a phone that has never opened
// Rounds there's nothing to read, and nothing is left behind.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addRoundsPhotos = function addRoundsPhotos(ed) {
  Object.assign(ed, { roundsPhotoFor });

  function openRounds() {
    return new Promise((done) => {
      let req;
      try { req = indexedDB.open('rounds'); } catch { done(null); return; }
      // No Rounds here yet: not made by us.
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

  // The talent's photo from Rounds as a data address, '' when there's none.
  async function roundsPhotoFor(talent) {
    const db = await openRounds();
    if (!db) return '';
    try {
      if (!db.objectStoreNames.contains('people') || !db.objectStoreNames.contains('photos')) return '';
      const people = await read(db, 'people', s => s.getAll());
      for (const p of ed.roundsMatches(people, talent)) {
        const ph = await read(db, 'photos', s => s.get(p.id));
        if (ph && ph.bytes) return await toDataUrl(new Blob([ph.bytes], { type: ph.type || 'image/jpeg' }));
      }
      return '';
    } finally {
      db.close();
    }
  }
};
