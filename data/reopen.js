// data/reopen.js: where the app opens. Back within 45 minutes, it opens
// straight into the notebook you had open; away longer, it opens on the shelf
// with that notebook in front (Starky, 17 Dec). The time you left is kept on
// this device only (localStorage), never sent anywhere. Loaded by the shelf's
// index.html before it draws, and by suite.js inside each notebook.
(function () {
  'use strict';
  const AWAY_MS = 45 * 60 * 1000;
  const LEFT_KEY = 'df-suite-left'; // when the app was last put away (ms since 1970)
  const IN_KEY = 'df-suite-in'; // the notebook open when it was (suite.js)
  const FRONT_KEY = 'df-suite-front'; // the book in front on the shelf (app.js)
  const RECENT_KEY = 'df-suite-recent'; // the books in front last, newest first (app.js)
  // The shelf's four notebooks, in its order (components/books.js).
  const IDS = ['ref', 'the-eye', 'contact-sheet', 'rounds'];

  const read = (store, k) => {
    let v = null;
    try { v = store.getItem(k); } catch (e) { /* private mode: nothing kept */ }
    return v;
  };
  const write = (store, k, v) => { try { if (v == null) store.removeItem(k); else store.setItem(k, v); } catch (e) { /* private mode: nothing kept */ } };

  // Away long enough to start from the shelf? No time kept (or a clock put
  // back) counts as just now, so the app does what it always did.
  function awayLong(left, now) {
    if (left == null || left === '') return false;
    const t = Number(left);
    return Number.isFinite(t) && now - t >= AWAY_MS;
  }

  // Put away (another app, the screen off, the window hidden): note the time.
  function markLeft(store, now) { write(store, LEFT_KEY, String(now)); }

  // Opened: how long it was away, then forget the time, so an app shut
  // without being put away first (the phone ran out) doesn't count as away.
  function cameBack(store, now) {
    const long = awayLong(read(store, LEFT_KEY), now);
    write(store, LEFT_KEY, null);
    return long;
  }

  // Put notebook id in front on the shelf, and first in Spread's order.
  function putInFront(store, id) {
    const i = IDS.indexOf(id);
    if (i < 0) return;
    write(store, FRONT_KEY, String(i));
    let kept = null;
    try { kept = JSON.parse(read(store, RECENT_KEY)); } catch (e) { /* not a list: start a new one */ }
    const others = Array.isArray(kept) ? kept.filter((x) => typeof x === 'string' && x !== id) : [];
    write(store, RECENT_KEY, JSON.stringify([id, ...others]));
  }

  // The shelf, as it starts: the notebook to go straight into ('ref/'), or
  // null to stay on the shelf. search is the page's ?query; back is true
  // when it came back with the browser's back button.
  function launch(store, now, search, back) {
    const inside = read(store, IN_KEY);
    const long = cameBack(store, now);
    if (!inside || back || /[?&](from|person)=/.test(search) || !IDS.includes(inside)) return null;
    if (!long) return `${inside}/`;
    write(store, IN_KEY, null);
    putInFront(store, inside);
    return null;
  }

  // Inside a notebook: note the time it's put away, and brought back after
  // 45 minutes or more, go to the shelf (goHome) with this notebook in front.
  // The same when the page itself is loaded again after that long (the
  // phone or the Mac reloads a page it had put to sleep).
  function watch(win, store, goHome) {
    const doc = win.document;
    if (cameBack(store, Date.now())) { goHome(); return; }
    const left = () => markLeft(store, Date.now());
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState === 'hidden') left();
      else if (cameBack(store, Date.now())) goHome();
    });
    win.addEventListener('pagehide', left);
  }

  window.DFReopen = { AWAY_MS, LEFT_KEY, IDS, awayLong, markLeft, cameBack, putInFront, launch, watch };
  // Inside a notebook (suite.js set DF_SUITE first, and loads this file).
  if (window.DF_SUITE) {
    try { watch(window, window.localStorage, () => window.DF_SUITE.home(true)); } catch (e) { /* no localStorage: opens as it always did */ }
  }
})();
