// The open shoot's page brought up to date when sync takes in a change to it
// from another device (Starky, 22 Dec: opening the app is enough, with
// nothing to close first). data/sync.js and data/photo-sync.js say when.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootRefresh = function addShootRefresh(ed) {
  Object.assign(ed, { shootPageFree, refreshOpenShoot, refreshOpenPhotos });

  // Whether the page holds nothing that isn't saved yet: nothing waiting to
  // be saved, not in the guide or still opening, and no hand on it just now.
  function shootPageFree() {
    return !ed.shootUnsaved && !ed.shootWizardActive && !ed.shootOpening && window.DFSyncParts.quietFor(1500);
  }

  // Filled in again from what's kept, on the page and at the place it was on.
  function refreshOpenShoot() {
    const id = ed.currentShootId;
    const modal = ed.shootModalOverlay.querySelector('.modal');
    const top = modal.scrollTop;
    ed.shootOpenAt = ed.shootOnFront ? { id: 'front', sub: 0 } : { id: ed.shootPageId, sub: ed.shootSub };
    ed.openShootModal(id);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (ed.currentShootId === id && !ed.shootModalOverlay.hidden) modal.scrollTop = top;
    }));
  }

  // Only the photos that came, so words being typed are left alone.
  // keys: the rows of photos written or taken away.
  async function refreshOpenPhotos(keys) {
    const id = ed.currentShootId;
    if (ed.shootModalOverlay.hidden || !id) return;
    const here = () => ed.currentShootId === id && !ed.shootModalOverlay.hidden;
    const came = new Set(keys);
    if (came.has(id)) ed.renderMoodboard();
    if (came.has(ed.finalImagesKey(id))) ed.renderFinalImages();
    if (came.has(id) || came.has(ed.finalImagesKey(id))) ed.shootHasImages = true;
    if (came.has(ed.projectPhotoKey(id))) {
      const src = ed.photoFromEntries(await ed.idbGetImages(ed.projectPhotoKey(id)));
      if (here()) ed.pendingProjectPhoto = src || null;
    }
    let faces = false;
    for (const t of ed.currentTalents.filter(x => x.id && came.has(ed.talentPhotoKey(id, x.id)))) {
      const src = ed.photoFromEntries(await ed.idbGetImages(ed.talentPhotoKey(id, t.id)));
      if (!here()) return;
      t.photo = src;
      faces = true;
    }
    if (faces) ed.renderTalents();
  }
};
