// The Eye open in two windows or tabs of one browser. Both keep the whole
// notebook in memory and save it to the same place, so a window left open
// used to write its old copy over what the other had saved, and sync then
// took the other's new shoots as deleted (24 Dec). Now each window knows the
// copy it last read or wrote. When another one has saved since, the two are
// put together the way sync puts two devices together
// (shared/data/sync-merge.js; where both changed the same words, this
// window's stay), before this window saves or syncs, and when it's free to
// be drawn again.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addOtherWindow = function addOtherWindow(ed) {
  Object.assign(ed, { noteKept, savedElsewhere, takeOtherWindow, showOtherWindow });
  let kept; // the saved notebook as this window last read or wrote it (null: there was none)
  let held; // the same as this window holds it (put in shape by load.js)

  const saved = () => localStorage.getItem(ed.STORAGE_KEY);
  function noteKept(text, asHeld = text) { kept = text; held = asHeld; }

  // Whether another window has saved since. A notebook that's gone (erased) isn't a save.
  function savedElsewhere() {
    const now = kept === undefined ? null : saved();
    return now !== null && now !== kept;
  }

  // The same record objects as before, holding what's new: whatever is being
  // done with one of them carries on with the one that will be saved.
  function sameObjects(before, after) {
    const had = new Map((before || []).filter(r => r && r.id).map(r => [r.id, r]));
    return after.map(r => {
      const old = had.get(r.id);
      if (!old) return r;
      Object.keys(old).forEach(k => { delete old[k]; });
      return Object.assign(old, r);
    });
  }

  // Puts the other window's copy together with this one's, here (this
  // window's next save keeps it). False when there was nothing to take in.
  function takeOtherWindow() {
    if (!savedElsewhere()) return false;
    const S = window.DFSyncParts;
    const text = saved();
    const theirs = ed.loadState(text);
    if (ed.loadFailed) return false; // nothing to take in: this window's copy is the good one
    const base = S.baseOf(ed.syncLists(JSON.parse(held)));
    const plan = S.planSync(ed.SYNC_STORES, ed.syncLists(ed.state), ed.syncLists(theirs), base);
    const next = ed.loadState(JSON.stringify(ed.fromSyncLists(JSON.parse(text), plan.data)));
    ed.carryPhotosOver(ed.state, next);
    for (const k of ['shoots', 'projects', 'journalEntries']) next[k] = sameObjects(ed.state[k], next[k]);
    Object.assign(ed.state, next);
    noteKept(text, JSON.stringify(theirs, ed.stripPhotos));
    return true;
  }

  // Takes it in and draws it, unless a popup is open, a box has the cursor,
  // or it changes the shoot whose page is open while that isn't saved. False
  // when it has to wait; the next save takes it in all the same.
  function showOtherWindow() {
    if (!savedElsewhere()) return true;
    const S = window.DFSyncParts;
    const here = ed.syncLists(ed.state);
    const there = ed.syncLists(ed.loadState(saved()));
    if (ed.loadFailed) return true;
    const free = ed.shootPageFree() && !ed.photosHoldOff(document);
    if (ed.syncHoldOff(document, here, here, S.same, there, ed.currentShootId, free)) return false;
    const openShoot = lists => lists.shoots.find(s => s.id === ed.currentShootId);
    const openChanged = !ed.shootModalOverlay.hidden && !S.same(openShoot(here), openShoot(there));
    takeOtherWindow();
    if (openChanged) ed.refreshOpenShoot();
    ed.renderAll();
    ed.hydratePhotos().then(filled => { if (filled) ed.renderAll(); }).catch(() => {});
    return true;
  }

  window.addEventListener('storage', (e) => { if (e.key === ed.STORAGE_KEY && ed.shootModalOverlay) showOtherWindow(); });
  window.addEventListener('focus', () => { if (ed.shootModalOverlay) showOtherWindow(); });
};
