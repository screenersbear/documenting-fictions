// A talent's photo from Rounds (Starky, 6 Dec): someone added in Rounds with
// a profile picture, who later becomes the talent on a shoot, has that
// picture as their talent photo already. Looked up when the talent popup
// opens on someone with no photo, as a name is typed, and when someone is
// picked from the people you know; a photo of their own, or one taken off
// with Remove, is never replaced. Saved before the look-up came back, the
// talent gets it just after. Who they are: components/rounds-match.js; the
// reading: data/rounds-photos.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootTalentRoundsPhoto = function addShootTalentRoundsPhoto(ed) {
  Object.assign(ed, { talentPhotoFromRounds });
  const nameInput = document.getElementById('talentModalNameInput');
  let typing = null;

  // Who the open popup is about, as typed so far.
  const asTyped = draft => ({ name: nameInput.value, socialHandles: draft.socialHandles });

  function talentPhotoFromRounds() {
    const draft = ed.talentModalDraft;
    if (!draft || draft.photo || draft.photoRemoved || !ed.hasText(nameInput.value)) return;
    ed.roundsPhotoFor(asTyped(draft)).then((src) => {
      if (!src || ed.talentModalDraft !== draft || draft.photo || draft.photoRemoved) return;
      draft.photo = src;
      ed.renderTalentModalPhoto();
    }).catch(() => {});
  }

  nameInput.addEventListener('input', () => {
    clearTimeout(typing);
    typing = setTimeout(talentPhotoFromRounds, 300);
  });

  // Before the save (which clears the draft) has run.
  document.getElementById('saveTalentModalBtn').addEventListener('click', () => {
    clearTimeout(typing);
    const draft = ed.talentModalDraft;
    const shootId = ed.currentShootId;
    if (!draft || draft.photo || draft.photoRemoved || !shootId || !ed.hasText(nameInput.value)) return;
    const id = draft.id;
    ed.roundsPhotoFor(asTyped(draft)).then((src) => {
      if (!src || ed.currentShootId !== shootId) return;
      const t = ed.currentTalents.find(x => x && x.id === id);
      if (!t || t.photo) return;
      t.photo = src;
      ed.savePhotoToIdb(ed.talentPhotoKey(shootId, id), src).catch(() => {});
      ed.renderTalents();
      ed.scheduleShootAutosave();
    }).catch(() => {});
  }, true);
};
