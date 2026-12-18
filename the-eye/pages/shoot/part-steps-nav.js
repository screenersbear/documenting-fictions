// The links at the foot of a part of a shoot: PREVIOUS with the part before
// it, NEXT with the part after, in The details' order (Starky, 18 Dec). The
// next step button stays in the bar below; these scroll with the page.
// Which parts come either side: components/part-steps.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addPartStepsNav = function addPartStepsNav(ed) {
  Object.assign(ed, { drawPartSteps });
  const nav = document.getElementById('shootPartSteps');
  const prev = document.getElementById('shootPartPrev');
  const next = document.getElementById('shootPartNext');

  function drawOne(btn, stop, s) {
    btn.hidden = !stop;
    if (!stop) { delete btn.dataset.page; return; }
    btn.dataset.page = stop.page;
    const name = ed.detailRowLabel(stop.key, s);
    btn.querySelector('.part-step-name').textContent = name;
    btn.setAttribute('aria-label', `${btn === prev ? 'Previous' : 'Next'}: ${name}`);
  }

  // pageId: the part that's open (null on the front page). s: the shoot as it stands.
  function drawPartSteps(pageId, s) {
    if (!pageId || !s) { nav.hidden = true; return; }
    const video = document.getElementById('shootCategory').value === 'video';
    const keys = ed.detailRowKeys(ed.isPostCaptureStatus(s.status), video, []);
    const steps = ed.partSteps(keys, pageId, ed.availableShootPages().map(p => p.id));
    drawOne(prev, steps.prev, s);
    drawOne(next, steps.next, s);
    nav.hidden = !steps.prev && !steps.next;
  }

  nav.addEventListener('click', (e) => {
    const btn = e.target.closest('.part-step');
    if (!btn || !btn.dataset.page) return;
    ed.saveShootNow();
    ed.showShootPage(btn.dataset.page);
  });
};
