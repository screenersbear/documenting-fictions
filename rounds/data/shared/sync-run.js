// Sync between devices, part 4 of 5: one sync, and when it runs. Each
// notebook hands over a source: { app, file, stores, read(), apply(data), fresh() }.
// read() gives its data cut into lists of records; apply(data) takes the lists
// both sides now agree on; fresh() is true while the notebook has nothing of
// his in it yet (only what a new notebook starts with), so a new device
// joining takes the synced copy whole instead of adding its starters to it. One sync reads the notebook's file in the private
// repository, puts the two copies together (sync-merge.js), takes in what
// came from the other side, and writes the file back only when this device
// has something new, on top of the version read; GitHub refuses a write on an
// older version, so it reads again and tries again, up to 4 times.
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
  // person (or Mother, on the Mac) can read it.
  const fileText = (app, data, device, now) => `${JSON.stringify({ app, version: VERSION, savedAt: now, from: device, data }, null, 2)}\n`;

  // The data in a file read back; anything else throws, in plain words.
  function readText(text, app) {
    let payload = null;
    try { payload = JSON.parse(text); } catch (e) { /* said below */ }
    if (!payload || payload.app !== app || !payload.data || typeof payload.data !== 'object') {
      throw new S.SyncError(`The synced file for ${app} isn't one this notebook can read. Nothing was changed.`, 'file');
    }
    return payload.data;
  }

  async function syncWith(cfg, source, now) {
    const base = await S.getBase(source.app);
    for (let tries = 0; tries < TRIES; tries++) {
      const remote = await S.readFile(cfg, source.file);
      const theirs = remote.text == null ? null : readText(remote.text, source.app);
      const takeWhole = !base && theirs && source.fresh && source.fresh();
      const plan = S.planSync(source.stores, takeWhole ? theirs : await source.read(), theirs, base);
      if (takeWhole) plan.changedHere = true;
      if (plan.changedHere) await source.apply(plan.data);
      const done = !plan.changedThere || (await S.writeFile(cfg, source.file, fileText(source.app, plan.data, cfg.device, now()), remote.sha));
      if (done) {
        await S.setBase(source.app, plan.base);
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

  // The Mac app's window is closing: the notebook's own step first (Layouts
  // shuts a layout open on screen, so its words can go). Never stops the close.
  function windowClosing() {
    try { if (typeof S.onClosing === 'function') S.onClosing(); } catch (e) { /* the window goes anyway */ }
  }

  window.DFSync = {
    syncNow, autoSync, fileText, readText, windowClosing,
    syncKey: S.syncKey, setSyncKey: S.setSyncKey, getStatus: S.getStatus, repoOf: S.repoOf,
  };
  Object.assign(S, { fileText, readText, syncWith, syncNow, autoSync });
})();
