// The sample shoot put away and cleared (the guided layer). Its things live
// under its own names: df-sample: in front of its localStorage keys and
// df-sample- in front of its databases, which is where the notebooks read
// and write while it's walked (../suite.js). So none of it is ever in your
// notebooks, your backups, your sync, the Pending count or Your year, and
// Clear the sample takes away every bit of it at once. The records are
// data/sample-shoot.js's. window.DFSampleStore. (Loaded before app.js.)
(function () {
  'use strict';
  const P = 'df-sample:';
  const DB = 'df-sample-';
  const MADE = 'df-sample-made';
  // Every database a notebook might make while it's walked, for a browser
  // that can't list them.
  const KNOWN = ['rounds', 'df-links', 'starky-moodboards', 'ref-notebook', 'contact-sheet', 'df-people', 'df-stickers', 'rounds-device'];
  // Rounds' stores and their keys (rounds/data/db.js), at its version.
  const ROUNDS = { version: 2, keys: { people: 'id', moves: 'id', photos: 'id', messages: 'kind', settings: 'key', passed: 'id', tombstones: 'id' } };
  // Yours, copied in so the notebooks look like yours: their colours, and Guide me.
  const COPY = ['ref-notebook-book', 'contact-sheet-book', 'rounds-book', 'df-app-color', 'df-guide'];
  // Each notebook's first visit and tips, as seen already: the walk opens
  // each at Noor's part, not at its welcome. Ref doesn't ask for new photos
  // or load its tagger for a sample.
  const SEEN = {
    'df-suite-welcomed-ref': '1', 'df-suite-welcomed-the-eye': '1', 'df-suite-welcomed-contact-sheet': '1', 'df-suite-welcomed-rounds': '1',
    'df-way-back-seen-ref': '1', 'df-way-back-seen-the-eye': '1', 'df-way-back-seen-contact-sheet': '1', 'df-way-back-seen-rounds': '1',
    'rounds-intro-seen': '1', 'ref-notebook-intro-seen': '1', 'ref-ask-new-photos': 'off', 'ref-notebook-tags': 'off',
    dailies_seen_photographer_prompt_v1: '1',
    dailies_seen_tab_intros_v1: JSON.stringify({ overview: true, shoots: true, archive: true, journal2: true, stats: true, 'shootmode:where': true, 'report:bell': true }),
  };

  const asked = (req) => new Promise((done, fail) => { req.onsuccess = () => done(req.result); req.onerror = () => fail(req.error); });
  // A database made fresh (clear() has just taken any old one away): its stores ({ name: keyPath, or null for none }).
  function make(idb, name, version, stores) {
    const req = idb.open(name, version);
    req.onupgradeneeded = () => {
      for (const [s, keyPath] of Object.entries(stores)) req.result.createObjectStore(s, keyPath ? { keyPath } : undefined);
    };
    return asked(req);
  }
  // Rows into a database: { store: [row] } (or [[key, value]] for a store with no keyPath).
  async function put(db, rows) {
    const names = Object.keys(rows);
    try {
      const tx = db.transaction(names, 'readwrite');
      for (const s of names) for (const r of rows[s]) { if (Array.isArray(r)) tx.objectStore(s).put(r[1], r[0]); else tx.objectStore(s).put(r); }
      await new Promise((done, fail) => { tx.oncomplete = done; tx.onabort = tx.onerror = () => fail(tx.error); });
    } finally {
      db.close();
    }
  }
  const drop = (idb, name) => new Promise((done) => {
    const req = idb.deleteDatabase(name);
    req.onsuccess = req.onerror = req.onblocked = () => done();
  });

  // The Eye's state for the sample, with your name and look as The Eye has them.
  function eyeState(sample, yours) {
    let mine = {};
    try { mine = JSON.parse(yours) || {}; } catch (e) { /* none yet */ }
    return JSON.stringify({ ...JSON.parse(sample), photographer: mine.photographer, presentation: mine.presentation });
  }

  const has = (w) => w.localStorage.getItem(P + MADE) !== null;

  // All of it gone: its keys and its databases.
  async function clear(w) {
    const ls = w.localStorage;
    Array.from({ length: ls.length }, (_, i) => ls.key(i)).filter((k) => k.startsWith(P)).forEach((k) => ls.removeItem(k));
    let names = KNOWN.map((n) => DB + n);
    if (w.indexedDB.databases) names = [...new Set([...names, ...(await w.indexedDB.databases()).map((d) => d.name).filter((n) => n && n.startsWith(DB))])];
    for (const n of names) await drop(w.indexedDB, n);
  }

  // The sample put away fresh (built: DFSample.build's), over any old one.
  async function seed(w, built) {
    await clear(w);
    const ls = w.localStorage;
    for (const [k, v] of Object.entries(SEEN)) ls.setItem(P + k, v);
    for (const k of COPY) { const v = ls.getItem(k); if (v !== null) ls.setItem(P + k, v); }
    for (const [k, v] of Object.entries(built.local)) ls.setItem(P + k, k === 'dailies_state_v1' ? eyeState(v, ls.getItem(k)) : v);
    const idb = w.indexedDB;
    await put(await make(idb, `${DB}rounds`, ROUNDS.version, ROUNDS.keys), built.rounds);
    await put(await make(idb, `${DB}df-links`, 1, { links: 'id', pictures: null }), { links: built.links });
    await put(await make(idb, `${DB}starky-moodboards`, 1, { images: null }), { images: Object.entries(built.eye) });
    ls.setItem(P + MADE, new Date().toISOString());
  }

  window.DFSampleStore = { seed, clear, has, eyeState, P, DB, ROUNDS, SEEN, COPY };
})();
