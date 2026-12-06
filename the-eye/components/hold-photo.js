// Press and hold a shoot's photo on its card to change it (Starky, 6 Dec):
// a shoot's row (and the Next shoot card) opens Change project photo, the
// mood board and final images to pick from or one from the phone; a
// project's box goes straight to the phone's photos for its cover, as
// CHANGE COVER PHOTO in its popup does. The photo grows a little once it's
// held long enough, and letting go opens the picker (a phone only lets a
// page open its photos on a lift of the finger). A move of the finger, as
// in a scroll, is not a hold. The tap that follows a hold doesn't open the
// shoot.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addHoldPhoto = function addHoldPhoto(ed) {
  Object.assign(ed, { holdPhotoToChange, changeShootPhoto, changeProjectPhoto });
  const HOLD_MS = 450;
  const MOVE_PX = 8;

  // Opens Change project photo for one shoot, on the shoot's ⋮ sheet.
  function changeShootPhoto(shootId) {
    if (!ed.state.shoots.some(s => s.id === shootId)) return;
    ed.openShootOptions(shootId);
    document.getElementById('changeProjectPhotoOptionBtn').click();
  }

  // A project's cover: its popup, then the phone's photos.
  function changeProjectPhoto(projectId) {
    ed.openProjectPopup(projectId);
    if (ed.openProjectId() === projectId) document.getElementById('projectPhotoBtn').click();
  }

  // card: what's tapped; photo: the picture on it; act: what a hold does.
  function holdPhotoToChange(card, photo, act) {
    if (!card || !photo) return;
    photo.classList.add('hold-photo');
    let hold = null;
    let swallow = false;
    const stop = () => {
      if (hold) clearTimeout(hold.timer);
      hold = null;
      photo.classList.remove('held');
    };
    photo.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      stop();
      const h = { id: e.pointerId, x: e.clientX, y: e.clientY, ready: false };
      h.timer = setTimeout(() => {
        h.ready = true;
        photo.classList.add('held');
        if (navigator.vibrate) navigator.vibrate(10);
      }, HOLD_MS);
      hold = h;
    });
    photo.addEventListener('pointermove', (e) => {
      if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) >= MOVE_PX) stop();
    });
    photo.addEventListener('pointerup', (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      const ready = hold.ready;
      stop();
      if (!ready) return;
      swallow = true;
      setTimeout(() => { swallow = false; }, 400);
      act();
    });
    photo.addEventListener('pointercancel', stop);
    photo.addEventListener('pointerleave', stop);
    // The phone's own menu for a held picture (Save, Share) stays away.
    photo.addEventListener('contextmenu', e => e.preventDefault());
    card.addEventListener('click', (e) => {
      if (!swallow) return;
      swallow = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);
  }
};
