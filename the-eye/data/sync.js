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
    // Another window saved since this one last looked: its changes are taken
    // in first, or sync would read them as undone here. While this one can't
    // be drawn again, the turn waits.
    read: () => {
      if (!ed.showOtherWindow()) throw new window.DFSyncParts.SyncError('Waiting for you to finish. It syncs again in a few seconds.', 'busy');
      readLists = ed.syncLists(ed.state);
      return readLists;
    },
    // A new device takes the synced copy whole and read() isn't called, so
    // what's here is noted now, or apply would wait for good (23 Dec).
    fresh: () => { readLists = ed.syncLists(ed.state); return ed.syncFresh(ed.state); },
    // Nothing saved here could be read when The Eye opened (data/load.js).
    lost: () => ed.notebookLost,
    found: () => { ed.notebookLost = false; },
    // What came from the other side, taken in the way a pull to refresh does:
    // saved, read back (so every shoot is put in shape), photos carried over,
    // and every tab drawn again.
    apply(data) {
      // A popup is open, a box has the cursor, something was saved while
      // sync was out, or the pull changes the shoot whose page is open and
      // that page has something unsaved on it: nothing is taken in, and the
      // next turn tries again.
      const P = window.DFSyncParts;
      const pageFree = ed.shootPageFree() && !ed.photosHoldOff(document);
      const open = lists => lists.shoots.find(s => s.id === ed.currentShootId);
      const openChanged = !ed.shootModalOverlay.hidden && !P.same(open(readLists), open(data));
      if (ed.syncHoldOff(document, readLists, ed.syncLists(ed.state), P.same, data, ed.currentShootId, pageFree)) {
        throw new P.SyncError('Waiting for you to finish. It syncs again in a few seconds.', 'busy');
      }
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem(ed.STORAGE_KEY)) || {}; } catch (e) { /* starts from nothing */ }
      localStorage.setItem(ed.STORAGE_KEY, JSON.stringify(ed.fromSyncLists(saved, data)));
      const previous = ed.state;
      const next = ed.loadState();
      if (ed.loadFailed) throw new P.SyncError("What came in couldn't be read, so nothing was changed.", 'file');
      ed.state = next;
      ed.noteKept(localStorage.getItem(ed.STORAGE_KEY), JSON.stringify(ed.state, ed.stripPhotos));
      ed.carryPhotosOver(previous, ed.state);
      if (openChanged) ed.refreshOpenShoot(); // before anything can save the old page over it
      ed.renderAll();
      if (ed.tellShelf) ed.tellShelf();
      ed.hydratePhotos().then(filled => { if (filled) ed.renderAll(); }).catch(() => {});
    },
  };

  // One turn, the words and then the photos, whatever is open (Starky, 22
  // Dec: opening the app is enough to load everything). What's changed here
  // always goes out; only taking something in can wait, for a popup or a box
  // being typed in (apply, above, and photo-sync.js's own).
  async function runOnce() {
    let r = null;
    let held = null;
    try { r = await window.DFSync.syncNow(source); } catch (err) {
      if (err.kind !== 'busy') throw err;
      held = err; // the photos still move, so an open popup never holds them up
    }
    if (r) ed.takeIdeaShoots(); // Ref's ideas, once what other devices made is here (data/idea-shoots-in.js)
    if (r && r.off) return r;
    // Notes from Claude, when they're turned on (data/claude-inbox-sync.js).
    if (r) await ed.claudeInboxTurn().catch(() => {});
    // Ref's boards on the shoots (shared/data/sync-links.js).
    const links = r ? await window.DFSyncParts.linkTurn().catch(() => ({})) : {};
    if (links.changed) await ed.refBoardsCame();
    if (window.DFSync.movePhotos) await ed.photoTurn();
    if (held && !ed.photosLeft) throw held;
    return Object.assign({}, r, { more: !!ed.photosLeft || !!links.more });
  }

  function startSync() {
    if (!window.DFSync) { ed.takeIdeaShoots(); return; }
    if (auto) return;
    auto = window.DFSync.autoSync(runOnce, (r) => {
      if (r.error && r.error.kind === 'auth' && !told) { told = true; ed.showNoticeToast(`Sync: ${r.error.message}`, 6000); }
    });
  }
  // Called by saveState: send it in a few seconds.
  function tellSync() { if (auto) auto.soon(); }
};
