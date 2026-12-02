// Keeping The Eye the same on every device (the phone, the Mac): its words go
// to the-eye/the-eye.json in the private sync repository, seconds after each
// save, and the other devices' changes come in on their own
// (shared/data/sync-run.js). Photos stay on each device. With no sync key
// (shelf, or Rounds' Options) nothing happens at all.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSync = function addSync(ed) {
  Object.assign(ed, { startSync, tellSync });
  let auto = null;
  let told = false; // a key GitHub turned down is said once, not every turn

  const source = {
    app: 'the-eye',
    file: 'the-eye/the-eye.json',
    stores: ed.SYNC_STORES,
    read: () => ed.syncLists(ed.state),
    fresh: () => ed.syncFresh(ed.state),
    // What came from the other side, taken in the way a pull to refresh does:
    // saved, read back (so every shoot is put in shape), photos carried over,
    // and every tab drawn again.
    apply(data) {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem(ed.STORAGE_KEY)) || {}; } catch (e) { /* starts from nothing */ }
      localStorage.setItem(ed.STORAGE_KEY, JSON.stringify(ed.fromSyncLists(saved, data)));
      const previous = ed.state;
      ed.state = ed.loadState();
      ed.carryPhotosOver(previous, ed.state);
      ed.renderAll();
      if (ed.tellShelf) ed.tellShelf();
      ed.hydratePhotos().then(filled => { if (filled) ed.renderAll(); }).catch(() => {});
    },
  };

  // One turn: skipped while a popup is open or a box has the cursor.
  const runOnce = () => (ed.syncBusy(document) ? Promise.resolve({ off: true }) : window.DFSync.syncNow(source));

  function startSync() {
    if (!window.DFSync || auto) return;
    auto = window.DFSync.autoSync(runOnce, (r) => {
      if (r.error && r.error.kind === 'auth' && !told) { told = true; ed.showNoticeToast(`Sync: ${r.error.message}`, 6000); }
    });
  }
  // Called by saveState: send it in a few seconds.
  function tellSync() { if (auto) auto.soon(); }
};
