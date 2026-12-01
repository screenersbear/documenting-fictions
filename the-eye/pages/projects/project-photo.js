// CHANGE COVER PHOTO in a project's popup (Starky, 1 Dec): straight to the
// phone's photos, then the same crop as a shoot's cover, and it goes on
// every day in the project (components/project-cover.js; the crop's
// confirm in pages/projects/photo-crop.js writes it).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addProjectsProjectPhoto = function addProjectsProjectPhoto(ed) {
  const input = document.getElementById('projectPhotoInput');

  document.getElementById('projectPhotoBtn').addEventListener('click', () => {
    if (!ed.openProjectId()) return;
    input.click();
  });

  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    const id = ed.openProjectId();
    if (!file || !id) return;
    ed.resizeImageFile(file, 1280, 0.72).then((dataUrl) => {
      ed.cropTargetShootId = null;
      ed.cropTargetProjectId = id;
      ed.openProjectPhotoCrop(dataUrl);
    }).catch(() => ed.showToast("That photo couldn't be opened."));
  });
};
