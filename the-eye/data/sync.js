// Keeping The Eye the same on every device (the phone, the Mac): its words go
// to the-eye/the-eye.json in the private sync repository, seconds after each
// save, and the other devices' changes come in on their own
// (shared/data/sync-run.js). The photos go after the words, in a file of
// their own (data/photo-sync.js). With no sync key (shelf, or Rounds'
// Options) nothing happens at all.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSync = function addSync(ed) {
  Object.assign(ed, { startSync, tellSync });
  let auto = null;
  let told = false; // a key GitHub turned down is said once, not every turn
  let readLists = null; // the notebook as this turn read it

  const source = {
    app: 'the-eye',
    file: 'the-eye/the-eye.json',
    stores: ed.SYNC_STORES,
    read: () => { readLists = ed.syncLists(ed.state); return readLists; },
    fresh: () => ed.syncFresh(ed.state),
    // What came from the other side, taken in the way a pull to refresh does:
    // saved, read back (so every shoot is put in shape), photos carried over,
    // and every tab drawn again.
    apply(data) {
      // A popup opened, a box got the cursor, something was saved while
      // sync was out, or the pull changes the shoot whose page is open:
      // nothing is taken in or sent, and the next turn tries again.
      const P = window.DFSyncParts;
      if (ed.syncHoldOff(document, readLists, ed.syncLists(ed.state), P.same, data, ed.currentShootId)) {
        throw new P.SyncError('Waiting for you to finish. It syncs again in a few seconds.', 'busy');
      }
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

  // One turn, the words and then the photos: skipped while a popup is open
  // or a box has the cursor. With only a shoot's page open the words still
  // go (it reopens by itself, so waiting for it to close could wait for
  // days); the photos wait for it to close, as a picture coming in for that
  // shoot isn't on its page yet.
  async function runOnce() {
    const why = ed.syncWhy(document);
    if (why === 'typing' || why === 'popup') return { off: true };
    const r = await window.DFSync.syncNow(source);
    // Notes from Claude, when they're turned on (data/claude-inbox-sync.js):
    // read only, so a page open doesn't hold them back.
    if (!r.off) await ed.claudeInboxTurn().catch(() => {});
    if (!r.off && !why && window.DFSync.movePhotos) {
      await ed.photoTurn();
      return Object.assign({}, r, { more: !!ed.photosLeft });
    }
    return r;
  }

  function startSync() {
    if (!window.DFSync || auto) return;
    auto = window.DFSync.autoSync(runOnce, (r) => {
      if (r.error && r.error.kind === 'auth' && !told) { told = true; ed.showNoticeToast(`Sync: ${r.error.message}`, 6000); }
    });
  }
  // Called by saveState: send it in a few seconds.
  function tellSync() { if (auto) auto.soon(); }
};
