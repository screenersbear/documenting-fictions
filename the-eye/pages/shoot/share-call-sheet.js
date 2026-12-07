// SHARE CALL SHEET (Starky, 7 Dec): a button at the foot of a shoot's page,
// under the details, that does what the ••• menu's Share as PDF does. It
// shows whenever that one would (pages/shoot/shoot-open.js decides).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShareCallSheet = function addShareCallSheet() {
  const real = document.getElementById('shareShootBtn');
  const btn = document.getElementById('shootFrontShareBtn');
  const match = () => { btn.hidden = real.hidden; };
  match();
  new MutationObserver(match).observe(real, { attributes: true, attributeFilter: ['hidden'] });
  btn.addEventListener('click', () => real.click());
};
