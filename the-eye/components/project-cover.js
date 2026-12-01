// A project's cover photo, changed from the project's own popup (Starky,
// 1 Dec: "allow changing project photo"): the one photo goes on every day
// in the project, so its box in the lists shows it whichever day leads.
// Shoots in, shoots out (no page, no saved data), so it's unit tested
// (tests/unit/the-eye/project-cover.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addProjectCover = function addProjectCover(ed) {
  Object.assign(ed, { withProjectCover });

  // { shoots, ids }: every shoot in the project with the new cover, the
  // others as they were, and the ids of the ones changed. Nothing changes
  // without a project or a photo.
  function withProjectCover(shoots, projectId, photo) {
    const list = Array.isArray(shoots) ? shoots : [];
    if (!projectId || typeof photo !== 'string' || !photo) return { shoots: list, ids: [] };
    const ids = [];
    const out = list.map((s) => {
      if (!s || s.projectId !== projectId) return s;
      ids.push(s.id);
      return { ...s, projectPhoto: photo };
    });
    return { shoots: ids.length ? out : list, ids };
  }
};
