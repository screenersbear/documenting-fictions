// The band on top of every section (pages/tabs.html .band): today's date in
// its label line, and the buttons every section's band repeats: the list,
// what's pending everywhere (shared/components/pending-sheet.js; a row of The
// Eye's own opens here, where it lives: the shoot's page, the project's, a
// section), and Options, which does what Overview's (#appMenuBtn) does.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addBand = function addBand(ed) {
  const dates = [...document.querySelectorAll('.band-date')];
  // FRI 13 NOV (the capitals are the band's): written again when the day changes.
  let shown = '';
  function writeDate() {
    const text = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
    if (text === shown) return;
    shown = text;
    dates.forEach((d) => { d.textContent = text; });
  }
  writeDate();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) writeDate(); });
  setInterval(writeDate, 60 * 1000);
  const options = document.getElementById('appMenuBtn');
  document.querySelectorAll('.band-options').forEach((b) => b.addEventListener('click', () => options.click()));

  // A row of The Eye's own on the list: { shoot }, { project } or { at }.
  function openFromList(p = {}) {
    if (p.shoot && ed.state.shoots.some((s) => s.id === p.shoot)) { ed.openShootModal(p.shoot); return; }
    if (p.project && ed.findProject(p.project)) { ed.openProjectPopup(p.project); return; }
    const tab = document.querySelector(`.tabbar .tab[data-view="${p.at || 'overview'}"]`) || document.querySelector('.tabbar .tab[data-view="overview"]');
    tab.click();
  }
  Object.assign(ed, { openFromList });
  if (window.DFList) window.DFList.setup({ here: 'the-eye', openHere: openFromList });
};
