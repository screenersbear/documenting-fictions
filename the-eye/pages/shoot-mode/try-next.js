// To try this shoot, in Shoot mode (Starky, 18 Dec): the try-next line from
// a Pattern in Reflections (pages/shoot/dig-sheet.js), shown at the next
// shoot after it was written, under Last time. Once shown at a shoot it
// belongs to that shoot, so it doesn't follow him to every shoot after.
// Which patterns and the claiming are in components/lesson-echoes.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootModeTryNext = function addShootModeTryNext(ed) {
  function showShootModeTryNext(shoot) {
    const el = document.getElementById('shootModeTryNext');
    const lines = ed.tryNextFor(shoot);
    el.hidden = !lines.length;
    if (!lines.length) { el.innerHTML = ''; return; }
    if (ed.claimTryNext(shoot)) ed.saveState();
    el.innerHTML = lines.map(e => `<span class="shoot-mode-last-time-lead">To try this shoot</span>${ed.escapeHtml(e.tryNext)}`).join('<br>');
  }

  Object.assign(ed, { showShootModeTryNext });
};
