// Sync between devices, part 6 of 6: pictures. The words travel in one file
// per notebook (sync-run.js); each photo travels on its own, once, as
// <folder>/<id>.jpg in the private sync repository. A photo never changes
// after it's added, so each device sends each of its photos once and fetches
// each one it's missing once. Sending goes one picture after another (GitHub
// refuses two writes to the repository at the same moment) and up to 30 a
// turn; fetching goes four at a time, up to 40 a turn; while more are left,
// the next turn starts at once (sync-run.js). Sends are kept under GitHub's
// limit on writes (60 a minute, 400 an hour here, below its own 80 and 500),
// and when GitHub asks to slow down, pictures wait as long as it says.
// (Starky, 2026-12-10: "speed up the photo sync"; it was six each way every 15 s.)
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const S = (window.DFSyncParts = window.DFSyncParts || {});
  const SEND_MOST = 30; // sent per turn
  const FETCH_MOST = 40; // fetched per turn
  const AT_ONCE = 4; // fetched side by side
  const PER_MINUTE = 60; // pictures written, at most
  const PER_HOUR = 400;
  // A photo no device has sent yet is looked for again 10 s later, then
  // twice as long after each miss, up to 5 minutes (Starky, 12 Dec: a new
  // layout's words came before its pictures were sent, and the phone then
  // waited ten minutes before looking again).
  const FIRST_WAIT = 10 * 1000;
  const LONGEST_WAIT = 5 * 60 * 1000;
  const MOST_MISSES = 20; // waits LONGEST_WAIT

  // The photos to move. listed: the photo ids in the notebook's records;
  // here: the ids whose picture this device has; sent: the ids this device
  // knows are in the repository; waiting: ids not to look for now.
  // { send: [ids], fetch: [ids] }, at most `most` each (a number, or
  // { send, fetch }).
  function photoPlan(listed, here, sent, waiting = [], most = { send: SEND_MOST, fetch: FETCH_MOST }) {
    const cap = typeof most === 'number' ? { send: most, fetch: most } : most;
    const has = new Set(here);
    const done = new Set(sent);
    const skip = new Set(waiting);
    const keep = new Set(listed);
    return {
      send: [...has].filter((id) => keep.has(id) && !done.has(id)).slice(0, cap.send),
      fetch: [...keep].filter((id) => !has.has(id) && !skip.has(id)).slice(0, cap.fetch),
    };
  }

  // How long to wait after `misses` looks that found nothing.
  function waitFor(misses) {
    const n = Math.max(1, Math.floor(Number(misses) || 0));
    return Math.min(LONGEST_WAIT, FIRST_WAIT * 2 ** Math.min(n - 1, 20));
  }

  // The ids still waiting at `now` from { id: { at, misses } }: when GitHub
  // last had nothing for it, and how many times in a row.
  const waitingAt = (looked, now) => Object.keys(looked).filter((id) => now - looked[id].at < waitFor(looked[id].misses));

  // How many pictures may be written now, given when the last ones were
  // (times, newest last), under `perMinute` and `perHour`.
  function writeRoom(times, now, perMinute = PER_MINUTE, perHour = PER_HOUR) {
    const lastMinute = times.filter((t) => now - t < 60 * 1000).length;
    const lastHour = times.filter((t) => now - t < 60 * 60 * 1000).length;
    return Math.max(0, Math.min(perMinute - lastMinute, perHour - lastHour));
  }

  // When GitHub said to slow down, the time to wait until; 0 when it didn't.
  const slowUntil = (err, now) => (err && err.wait > 0 ? now + err.wait : 0);

  const looked = {}; // per notebook: { id: when GitHub last had nothing for it }, for this visit
  const wrote = []; // when pictures were written from this page, for the limits
  let pausedUntil = 0; // GitHub asked to slow down: pictures wait until then
  let lastPics = null; // the notebook's pictures as last moved, for photosLeft

  // Fetches ids AT_ONCE at a time, and keeps them one after another, in
  // order, since keeping reads and writes the notebook's own lists. One
  // GitHub has nothing for yet is noted in `mine` with the time.
  // { got: [ids kept], error }: an error stops it after that group. One the
  // notebook had no use for (keep gives false) isn't counted as got, or every
  // turn would fetch it again and draw the page again: it waits the longest.
  async function fetchAll(cfg, pics, ids, mine, now) {
    const got = [];
    let error = null;
    for (let i = 0; i < ids.length && !error; i += AT_ONCE) {
      const group = ids.slice(i, i + AT_ONCE);
      const answers = await Promise.all(group.map((id) => S.getBytes(cfg, `${pics.folder}/${id}.jpg`).then((bytes) => ({ id, bytes }), (err) => ({ id, err }))));
      for (const a of answers) {
        if (a.err) error = error || a.err;
        else if (!a.bytes) mine[a.id] = { at: now(), misses: ((mine[a.id] && mine[a.id].misses) || 0) + 1 };
        else if ((await pics.keep(a.id, a.bytes)) === false) mine[a.id] = { at: now(), misses: MOST_MISSES };
        else { got.push(a.id); delete mine[a.id]; }
      }
    }
    return { got, error };
  }

  // One turn of pictures. pics: { app, folder, listed(), here(), read(id), keep(id, bytes) }.
  // { sent, got, more }: how many moved each way, and whether more are left
  // to move now (the next turn starts at once).
  async function movePhotos(pics, now = Date.now) {
    lastPics = pics;
    const cfg = await S.syncKey();
    if (!cfg) return { sent: 0, got: 0, more: false };
    if (now() < pausedUntil) return { sent: 0, got: 0, more: false };
    const key = `sent-${pics.app}`;
    const sent = new Set(await S.getMeta(key, []));
    const mine = (looked[pics.app] = looked[pics.app] || {});
    const all = photoPlan(await pics.listed(), await pics.here(), sent, waitingAt(mine, now()), { send: Infinity, fetch: Infinity });
    const room = Math.min(SEND_MOST, writeRoom(wrote, now()));
    const send = all.send.slice(0, room);
    const fetch = all.fetch.slice(0, FETCH_MOST);
    let moved = 0;
    let stop = null;
    for (const id of send) {
      const bytes = await pics.read(id);
      if (!bytes) continue;
      let ok;
      try { ok = await S.putBytes(cfg, `${pics.folder}/${id}.jpg`, bytes); } catch (err) { stop = err; break; }
      wrote.push(now());
      if (ok) { sent.add(id); moved += 1; }
    }
    while (wrote.length && now() - wrote[0] >= 60 * 60 * 1000) wrote.shift(); // only the last hour counts
    let got = 0;
    if (!stop) {
      const r = await fetchAll(cfg, pics, fetch, mine, now);
      r.got.forEach((id) => sent.add(id)); // it's in the repository, so there's no sending it back
      got = r.got.length;
      stop = r.error;
    }
    if (moved || got) await S.setMeta(key, [...sent]);
    if (stop) {
      pausedUntil = slowUntil(stop, now());
      if (!pausedUntil) throw stop;
      return { sent: moved, got, more: false };
    }
    const more = (moved > 0 || got > 0) && (all.send.length > send.length || all.fetch.length > fetch.length);
    return { sent: moved, got, more };
  }

  // Between tests: the limits and any pause start over.
  function resetPhotoPace() { wrote.length = 0; pausedUntil = 0; lastPics = null; Object.keys(looked).forEach((k) => delete looked[k]); }

  // How many of this notebook's photos this device still has to send. The
  // Mac app asks when its window is closed, and stays open sending until
  // it's 0 (Starky, 14 Dec, mac/keep-sending.swift). 0 with no key.
  async function photosLeft() {
    if (!lastPics || !(await S.syncKey())) return 0;
    const sent = await S.getMeta(`sent-${lastPics.app}`, []);
    return photoPlan(await lastPics.listed(), await lastPics.here(), sent, [], { send: Infinity, fetch: 0 }).send.length;
  }

  // One turn now (the window is closed, so no timer runs one), then how many are left.
  async function sendLeft() {
    if (typeof S.runNow === 'function') await S.runNow();
    return photosLeft();
  }

  // The photos of a notebook GitHub had nothing for yet, as above.
  const lookedFor = (app) => looked[app] || {};

  Object.assign(S, { photoPlan, waitFor, waitingAt, writeRoom, slowUntil, movePhotos, resetPhotoPace, lookedFor, photosLeft, sendLeft });
  if (window.DFSync) Object.assign(window.DFSync, { movePhotos, photosLeft, sendLeft });
})();
