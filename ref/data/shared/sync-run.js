// Sync between devices, part 5 of 6: one sync, and when it runs. Each
// notebook hands over a source: { app, file, stores, read(), apply(data), fresh() }.
// read() gives its data cut into lists of records; apply(data) takes the lists
// both sides now agree on; fresh() is true while the notebook has nothing of
// his in it yet (only what a new notebook starts with), so a new device
// joining takes the synced copy whole instead of adding its starters to it. One sync reads the notebook's file in the private
// repository, puts the two copies together (sync-merge.js), takes in what
// came from the other side, and writes the file back only when this device
// has something new, on top of the version read; GitHub refuses a write on an
// older version, so it reads again and tries again, up to 4 times. What was
// changed here is dated before GitHub is asked, so a change made offline
// keeps its own time (sync-times.js), and the newest one wins a clash.
// Something saved here while GitHub was answering is never written over: the
// two copies are put together again from what's here now (22 Dec).
// (lost(), when it has one, is true while its own copy couldn't be read, and
// found() is called once a sync has brought it back: 24 Dec.)
// It runs when the notebook opens, 1.5 s after anything is saved, every 5 s
// while it's in front (a look at a file that hasn't changed costs nothing
// against GitHub's limits), coming back to the front, when the connection
// returns, and straight away again while pictures are still moving
// (Starky, 2026-12-10: "I want to speed up everything"; it was 4 s and 15 s). window.DFSync. The master copy: tools/sync.py shared copies it
// into each notebook.
(function () {
  'use strict';
  const S = window.DFSyncParts;
  const TRIES = 4;
  const VERSION = 1;

  // The file as written: { app, version, savedAt, from, data }, pretty, so a
  // person (or Mother, on the Mac) can read it; edited: when things in it were
  // changed, if any are known (sync-times.js).
  const fileText = (app, data, device, now, edited = {}) => `${JSON.stringify({
    app, version: VERSION, savedAt: now, from: device, data, ...(Object.keys(edited).length ? { edited } : {}),
  }, null, 2)}\n`;

  // A file read back whole; anything else throws, in plain words.
  function readFileText(text, app) {
    let payload = null;
    try { payload = JSON.parse(text); } catch (e) { /* said below */ }
    if (!payload || payload.app !== app || !payload.data || typeof payload.data !== 'object') {
      throw new S.SyncError(`The synced file for ${app} isn't one this notebook can read. Nothing was changed.`, 'file');
    }
    return payload;
  }
  const readText = (text, app) => readFileText(text, app).data;

  async function syncWith(cfg, source, now) {
    const { app, stores } = source;
    // A restore while this turn is out (sync-afresh.js) changes the mark:
    // then nothing read before it is written or kept.
    const mark = await S.getMeta(`afresh-${app}`);
    const steady = async () => {
      if ((await S.getMeta(`afresh-${app}`)) !== mark) throw new S.SyncError('A backup was just restored here. It syncs again in a few seconds.', 'busy');
    };
    // The notebook couldn't be read, or isn't there any more, though it was
    // synced before (the source's lost()): nothing here was deleted, so the
    // device joins again and takes the synced copy back.
    let base = source.lost && source.lost() ? null : await S.getBase(app);
    let edits = await S.getEdits(app);
    const note = async (data, from) => {
      const next = S.noteEdits(stores, data, base, edits, now(), from);
      if (!S.same(next, edits)) await S.setEdits(app, next);
      edits = next;
    };
    if (base) await note(await source.read());
    for (let tries = 0; tries < TRIES; tries++) {
      const remote = await S.readFile(cfg, source.file);
      const file = remote.text == null ? null : readFileText(remote.text, app);
      const theirs = file && file.data;
      // No file though this device synced before: it was taken out, or the
      // repository is new. Nothing was deleted there: everything here goes.
      if (!theirs && base) { base = null; await S.setMeta(`sent-${app}`, []); }
      const takeWhole = !base && theirs && source.fresh && source.fresh();
      const mine = takeWhole ? theirs : await source.read();
      await steady();
      await note(mine, S.fromFile(file));
      const plan = S.planSync(stores, mine, theirs, base, { later: S.laterThere(edits, file), join: source.join, joinFirst: source.joinFirst });
      if (takeWhole) plan.changedHere = true;
      if (plan.changedHere) {
        if (!takeWhole && !S.same(await source.read(), mine)) continue; // saved here meanwhile
        await source.apply(plan.data);
        await note(plan.data, S.fromFile(file));
      }
      await steady();
      const at = now();
      const done = !plan.changedThere || (await S.writeFile(cfg, source.file, fileText(app, plan.data, cfg.device, at, S.editedTimes(stores, plan.data, edits, file, at)), remote.sha));
      if (done) {
        await steady();
        await S.setBase(app, plan.base);
        await S.setEdits(app, {});
        if (source.found) source.found();
        return { changedHere: plan.changedHere, sent: plan.changedThere, clashes: plan.clashes };
      }
    }
    throw new S.SyncError('Another device kept syncing at the same moment. It tries again shortly.', 'busy');
  }

  // One sync. { off: true } with no key; otherwise { changedHere, sent, clashes }.
  // How it went is kept for the notebook's Sync row.
  async function syncNow(source, now = () => new Date().toISOString()) {
    const cfg = await S.syncKey();
    if (!cfg) return { off: true };
    try {
      await S.sameRepo(source.app, cfg.repo);
      const r = await syncWith(cfg, source, now);
      await S.setStatus(source.app, { at: now(), ok: true, error: null, repo: cfg.repo });
      return r;
    } catch (err) {
      const e = err instanceof S.SyncError ? err : new S.SyncError('Sync stopped partway. It tries again shortly.', 'server');
      await S.setStatus(source.app, { at: now(), ok: false, error: e.message, repo: cfg.repo });
      throw e;
    }
  }

  // Runs sync on its own. run(): one sync; onResult(result or { error }).
  // A result with more: true (pictures still to move) runs the next turn
  // at once. { soon(), stop() }: soon() after a save, stop() for good.
  function autoSync(run, onResult, { soon = 1500, every = 5000, again = 3000, next = 300, win = window, doc = document } = {}) {
    let timer = null;
    let lastRun = 0;
    let chain = Promise.resolve();
    let stopped = false;
    const stops = [];
    const request = (delay) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        lastRun = Date.now();
        chain = chain.then(run).then((r) => {
          if (!r || !r.off) onResult(r);
          if (r && r.more && !timer && !stopped) request(next);
        }, (error) => onResult({ error }));
      }, delay);
    };
    // A turn straight away, after any under way, its result handed back: the
    // Mac app runs turns this way once its window is closed (14 Dec).
    const now = () => {
      if (stopped) return Promise.resolve(undefined);
      lastRun = Date.now();
      const turn = chain.then(run).then((r) => { if (!r || !r.off) onResult(r); return r; }, (error) => { onResult({ error }); return { error }; });
      chain = turn;
      return turn;
    };
    S.runNow = now;
    stops.push(() => { if (S.runNow === now) delete S.runNow; });
    const listen = (target, type, fn) => { target.addEventListener(type, fn); stops.push(() => target.removeEventListener(type, fn)); };
    const front = () => doc.visibilityState === 'visible';
    listen(doc, 'visibilitychange', () => {
      if (front()) { if (Date.now() - lastRun > again) request(0); } else if (timer) request(0); // leaving with something unsent: now
    });
    listen(win, 'focus', () => { if (Date.now() - lastRun > again) request(0); });
    listen(win, 'online', () => request(0));
    const tick = setInterval(() => { if (front()) request(0); }, every);
    stops.push(() => clearInterval(tick));
    request(0);
    return {
      soon: () => request(soon),
      now,
      stop: () => { stopped = true; stops.splice(0).forEach((f) => f()); clearTimeout(timer); timer = null; },
    };
  }

  // Whether nothing has been touched or typed for `ms`: a page may have a
  // change on it that's saved a moment later, so what comes in for that page
  // waits until his hands are off it.
  let lastTouch = 0;
  let held = false;
  const touched = (down) => () => { lastTouch = Date.now(); if (down !== undefined) held = down; };
  for (const [type, down] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false], ['dragend', false], ['blur', false], ['touchmove'], ['keydown'], ['input']]) {
    window.addEventListener(type, touched(down), { capture: true, passive: true });
  }
  const quietFor = (ms) => !held && Date.now() - lastTouch >= ms;

  // The Mac app's window is closing: the notebook's own step first (Layouts
  // shuts a layout open on screen, so its words can go). Never stops the close.
  function windowClosing() {
    try { if (typeof S.onClosing === 'function') S.onClosing(); } catch (e) { /* the window goes anyway */ }
  }

  window.DFSync = {
    syncNow, autoSync, fileText, readText, windowClosing,
    syncKey: S.syncKey, setSyncKey: S.setSyncKey, getStatus: S.getStatus, repoOf: S.repoOf,
  };
  Object.assign(S, { fileText, readText, syncWith, syncNow, autoSync, quietFor });
})();
