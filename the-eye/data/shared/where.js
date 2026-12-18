// Where I want to be (Starky, 18 Dec): one to three directions for your
// photography, in your own words ("more surreal portraits"). Shown at the top
// of the shelf's pencil sheet (pages/shelf-pencil.js) and kept whole in Ref
// (pages/where.js). Kept on this device only, in localStorage (df-where).
// window.DFWhere.
(function () {
  'use strict';
  const KEY = 'df-where';
  const MOST = 3; // directions
  const LONG = 120; // characters in one
  const text = (s) => s.replace(/\s+/g, ' ').trim(); // only ever words (tidy checks)
  const tidy = (list) => (Array.isArray(list) ? list : []).map((x) => (typeof x === 'string' ? text(x).slice(0, LONG) : '')).filter(Boolean).slice(0, MOST);
  // What's kept, at most three, never anything but words.
  function readWhere(store) {
    try { return tidy(JSON.parse(store.getItem(KEY))); } catch (e) { return []; }
  }
  // Keeps up to three, blanks left out: gives what was kept (none: the key goes).
  function setWhere(store, list) {
    const kept = tidy(list);
    try { if (kept.length) store.setItem(KEY, JSON.stringify(kept)); else store.removeItem(KEY); } catch (e) { /* private mode: nothing kept */ }
    return kept;
  }
  window.DFWhere = { KEY, MOST, LONG, readWhere, setWhere };
})();
