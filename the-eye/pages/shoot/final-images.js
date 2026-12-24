// Final images on the shoot page.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootFinalImages = function addShootFinalImages(ed) {
  Object.assign(ed, { renderFinalImages });
  function renderFinalImages() {
    const grid = document.getElementById('finalImagesGrid');
    grid.innerHTML = '';
    return ed.idbGetImages(ed.finalImagesKey(ed.currentShootId)).then(images => {
      grid.innerHTML = images.length ? '' : '<p class="empty-hint">No final images yet.</p>';
      const shoot = ed.state.shoots.find(s => s.id === ed.currentShootId);
      images.forEach((img, idx) => {
        const thumb = document.createElement('div');
        thumb.className = 'moodboard-thumb';
        // A final marked as showing an idea wears its mark (pages/shoot/idea-final-mark.js).
        thumb.innerHTML = `<img src="${img.src}" alt="" data-idx="${idx}" />${ed.finalIdeaMarkHtml(img, shoot)}<button type="button" class="final-thumb-delete" data-idx="${idx}"><svg class="x-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg></button>`;
        grid.appendChild(thumb);
      });
      grid.querySelectorAll('.final-thumb-delete').forEach(btn => {
        btn.addEventListener('click', async () => {
          // Taken before asking: the photo belongs to the shoot it was tapped on.
          const key = ed.finalImagesKey(ed.currentShootId);
          if (!(await ed.askDeletePhoto())) return;
          ed.idbGetImages(key).then(imgs => {
            imgs.splice(Number(btn.dataset.idx), 1);
            return ed.idbSetImages(key, imgs);
          }).then(renderFinalImages);
        });
      });
      grid.querySelectorAll('.moodboard-thumb img').forEach(imgEl => {
        imgEl.addEventListener('click', () => {
          ed.openImageViewer(images, Number(imgEl.dataset.idx), ed.finalImagesKey(ed.currentShootId), renderFinalImages);
        });
      });
      ed.drawCompareRow(); // Compare with the mood board (board-compare.js)
    }).catch(() => { grid.innerHTML = ''; });
  }

  document.getElementById('addFinalPhotos').addEventListener('click', () => {
    document.getElementById('finalImagesFileInput').click();
  });

  document.getElementById('finalImagesFileInput').addEventListener('change', (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    // Belt-and-braces: the section is hidden for video, but a picker opened
    // just before a category flip could still land here.
    if (ed.isVideoCategory(document.getElementById('shootCategory').value)) return;
    // The photos belong to the shoot they were picked on, even if making them
    // smaller takes long enough for another one to be opened.
    const shootId = ed.currentShootId;
    const stillOpen = () => ed.currentShootId === shootId && !ed.shootModalOverlay.hidden;
    const saved = () => ed.state.shoots.find(s => s.id === shootId);
    let added = [];
    Promise.all(files.map(f => ed.resizeImageFile(f, 1280, 0.72)))
      .then(newImages => {
        // A shoot closed before it was ever saved is gone: no photos are left behind for it.
        if (!stillOpen() && !saved()) return null;
        added = newImages;
        return ed.idbGetImages(ed.finalImagesKey(shootId));
      })
      .then(existing => {
        if (!existing) return null;
        // Every batch of finals gives the shoot a new cover: the first of
        // the new ones (Starky, 7 Dec: "whenever you add photos to a shoot,
        // one of those photos becomes the new project photo").
        const combined = existing.concat(added.map(src => ({ src, caption: '' })));
        return ed.idbSetImages(ed.finalImagesKey(shootId), combined)
          .then(() => ed.resizeDataUrlThumb(added[0], 200, 0.6))
          .then(thumb => {
            if (stillOpen()) ed.pendingProjectPhoto = thumb;
            else if (saved()) saved().projectPhoto = thumb;
            return ed.savePhotoToIdb(ed.projectPhotoKey(shootId), thumb);
          });
      })
      .then(() => {
        if (!added.length) return null;
        if (stillOpen()) {
          ed.shootHasImages = true;
          ed.scheduleShootAutosave();
          renderFinalImages();
        } else ed.renderAll();
        return ed.passFinalsOn(shootId).then(() => { if (stillOpen()) ed.renderPassedOn(); });
      })
      // Then, in the suite: send any of the new ones to Ref, in batches? (finals-ref.js);
      // once that's done, one of them as each person's new photo? (profile-photos.js);
      // then, were any an example of an idea tried here? (idea-examples.js)
      .then(() => {
        if (!added.length) return;
        const imgs = added.map(src => ({ src }));
        // and last, compare them with the mood board? (board-compare.js)
        const examples = () => ed.offerIdeaExamples(shootId, added).catch(console.error)
          .then(() => ed.offerBoardCompare(shootId)).catch(console.error);
        ed.offerFinalsToRef(shootId, imgs, () => ed.offerProfilePhotos(shootId, imgs, examples));
      })
      .catch(ed.noteStorageFull);
  });
};
