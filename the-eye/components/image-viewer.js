// The image viewer: a picture full size (mood boards, final images, the Journal).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addImageViewer = function addImageViewer(ed) {
  Object.assign(ed, { openImageViewer, showViewerImage, saveViewerCaption, closeImageViewer });
  // ---------- Image viewer (full-size view, shared by mood board + final images + journal photos) ----------
  const imageViewerOverlay = document.getElementById('imageViewerOverlay');
  const imageViewerImg = document.getElementById('imageViewerImg');
  const imageViewerMenu = document.getElementById('imageViewerMenu');
  const imageViewerStage = document.getElementById('imageViewerStage'); ed.imageViewerStage = imageViewerStage;
  const imageViewerCaptionOverlay = document.getElementById('imageViewerCaptionOverlay'); ed.imageViewerCaptionOverlay = imageViewerCaptionOverlay;
  const imageViewerCaptionText = document.getElementById('imageViewerCaptionText');
  const imageViewerAddCaptionBtn = document.getElementById('imageViewerAddCaptionBtn'); ed.imageViewerAddCaptionBtn = imageViewerAddCaptionBtn;
  const imageViewerCaptionInput = document.getElementById('imageViewerCaptionInput'); ed.imageViewerCaptionInput = imageViewerCaptionInput;
  ed.viewerImages = [];
  ed.viewerIndex = null;
  let viewerStorageKey = null;
  let viewerOnUpdate = null;
  let viewerName = '';

  function renderViewerCaption() {
    const img = ed.viewerImages[ed.viewerIndex];
    const caption = (img && img.caption) || '';
    imageViewerCaptionOverlay.hidden = !caption;
    imageViewerCaptionOverlay.classList.remove('caption-faded');
    imageViewerCaptionText.textContent = caption;
    imageViewerAddCaptionBtn.textContent = caption ? 'Edit caption' : '+ Add caption';
    // Captions live in the IndexedDB collection the viewer was opened from, so
    // an image with no collection behind it (a talent photo, stored on the
    // talent object) can't offer them.
    imageViewerAddCaptionBtn.hidden = !viewerStorageKey;
    imageViewerCaptionInput.hidden = true;
    ed.renderViewerIdeas(); // a final's ideas, over it (pages/shoot/idea-final-mark.js)
  }

  // onUpdate re-renders whichever grid opened the viewer after a caption
  // edit; allowProjectPhoto false leaves only Save image in the menu (no
  // "set as cover photo" or delete) when the viewer is opened from a
  // context with no project photo (e.g. journal entry photos, a past
  // shoot's board). name: what a saved picture is called (else the shoot's
  // "<name> mood board", from storageKey).
  function openImageViewer(images, idx, storageKey, onUpdate, allowProjectPhoto, name) {
    ed.viewerImages = images;
    ed.viewerIndex = idx;
    viewerStorageKey = storageKey;
    ed.viewerKey = storageKey; // for Shows an idea on a final (pages/shoot/idea-flag.js)
    viewerOnUpdate = onUpdate || null;
    viewerName = name || '';
    imageViewerImg.src = images[idx].src;
    imageViewerMenu.hidden = true;
    const own = allowProjectPhoto !== false;
    document.getElementById('setProjectPhotoFromViewer').hidden = !own;
    document.getElementById('deleteImageFromViewer').hidden = !own;
    renderViewerCaption();
    imageViewerOverlay.hidden = false;
    allowViewportZoom(true);
  }

  // The page's own viewport meta pins maximum-scale=1 (no pinch-zoom
  // anywhere) so an accidental double-tap doesn't zoom the whole app while
  // filling out a form — but that blocks pinch-zoom on a full-screen photo
  // too, e.g. a mood board image in Shoot Mode, where it's exactly what
  // you'd want. Relaxed only while the image viewer is open, restored the
  // moment it closes, so the rest of the app keeps its normal no-zoom feel.
  function allowViewportZoom(allow) {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    // interactive-widget only on Android, as index.html adds it: Safari logs an error for it.
    const widget = /Android/i.test(navigator.userAgent) ? ', interactive-widget=resizes-content' : '';
    meta.setAttribute(
      'content',
      `width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=${allow ? 5 : 1}${widget}`
    );
  }

  function showViewerImage(idx) {
    if (idx < 0 || idx >= ed.viewerImages.length || idx === ed.viewerIndex) return;
    if (!imageViewerCaptionInput.hidden) saveViewerCaption(imageViewerCaptionInput.value.trim());
    ed.viewerIndex = idx;
    imageViewerImg.src = ed.viewerImages[idx].src;
    renderViewerCaption();
  }

  function saveViewerCaption(newCaption) {
    // No collection key means nothing to write back to (see renderViewerCaption).
    if (!viewerStorageKey) return;
    const key = viewerStorageKey;
    const index = ed.viewerIndex;
    ed.idbGetImages(key).then(imgs => {
      // Opening the caption box and leaving it as it was isn't an edit —
      // nothing to write, and (for a multi-day project) nothing to mirror.
      if (!imgs[index] || (imgs[index].caption || '') === newCaption) {
        renderViewerCaption();
        return;
      }
      imgs[index].caption = newCaption;
      ed.viewerImages = imgs;
      return ed.idbSetImages(key, imgs).then(() => {
        renderViewerCaption();
        if (viewerOnUpdate) viewerOnUpdate();
        // A mood board's key is its shoot id (final images and journal
        // photos use other keys, which onShootImagesChanged ignores).
        ed.onShootImagesChanged(key, { board: true });
      });
    });
  }

  function closeImageViewer() {
    if (!imageViewerCaptionInput.hidden) saveViewerCaption(imageViewerCaptionInput.value.trim());
    imageViewerOverlay.hidden = true;
    imageViewerMenu.hidden = true;
    allowViewportZoom(false);
  }

  document.getElementById('closeImageViewer').addEventListener('click', closeImageViewer);

  document.getElementById('imageViewerMenuBtn').addEventListener('click', () => {
    imageViewerMenu.hidden = !imageViewerMenu.hidden;
  });

  // Save image (Starky, 7 Dec: to reuse one from a mood board): the
  // picture as a file, to the iPhone's share sheet (Save Image) or a download.
  function viewerFileBase() {
    if (viewerName) return viewerName;
    const s = viewerStorageKey && ed.state.shoots.find(x => x.id === viewerStorageKey);
    return s ? `${ed.shootDisplayName(s)} mood board` : 'The Eye picture';
  }
  document.getElementById('saveImageFromViewer').addEventListener('click', async () => {
    imageViewerMenu.hidden = true;
    const img = ed.viewerImages[ed.viewerIndex];
    if (!img || !img.src) return;
    const base = viewerFileBase();
    const idx = ed.viewerImages.length > 1 ? ed.viewerIndex : -1;
    try {
      let file = ed.pictureFile(img.src, base, idx);
      if (!file) {
        const blob = await (await fetch(img.src)).blob();
        file = new File([blob], ed.pictureFileName(base, idx, blob.type), { type: blob.type || 'image/jpeg' });
      }
      await window.DFDataParts.saveFile(file);
    } catch (e) {
      ed.showToast("That picture couldn't be saved.");
    }
  });

  document.getElementById('setProjectPhotoFromViewer').addEventListener('click', () => {
    const img = ed.viewerImages[ed.viewerIndex];
    if (!img) return;
    imageViewerMenu.hidden = true;
    ed.openProjectPhotoCrop(img.src);
  });

  document.getElementById('deleteImageFromViewer').addEventListener('click', async () => {
    imageViewerMenu.hidden = true;
    if (!ed.viewerImages[ed.viewerIndex]) return;
    // Which photo is taken before asking, so it's the one that was showing.
    const deletedIndex = ed.viewerIndex;
    const key = viewerStorageKey;
    if (!(await ed.askDeletePhoto())) return;
    // Only while the viewer's still up on the same photos — it should be,
    // with the popup sitting over it.
    if (imageViewerOverlay.hidden || viewerStorageKey !== key) return;
    ed.idbGetImages(key).then(imgs => {
      imgs.splice(deletedIndex, 1);
      return ed.idbSetImages(key, imgs).then(() => imgs);
    }).then(imgs => {
      ed.viewerImages = imgs;
      if (viewerOnUpdate) viewerOnUpdate();
      ed.onShootImagesChanged(key, { board: true });
      if (!imgs.length) {
        closeImageViewer();
        return;
      }
      ed.viewerIndex = Math.min(deletedIndex, imgs.length - 1);
      imageViewerImg.src = imgs[ed.viewerIndex].src;
      renderViewerCaption();
    });
  });
};
