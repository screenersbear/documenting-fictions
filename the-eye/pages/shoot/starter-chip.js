// START FROM THE <KIND> LIST over an empty shot list (the guided layer's
// starter lists, components/starter-lists.js): shown only while Guide me is
// on, the shot list has nothing written on it and the shoot's kind has a
// list. A tap fills the shot list (its must-haves starred) and puts the
// list's "before the day" lines at the end of Shooting notes, then it goes.
// The same slot shows in the new shoot guide's Visuals chapter, which lends
// the shoot page's own pieces.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addStarterChip = function addStarterChip(ed) {
  const slot = document.getElementById('shotStarterSlot');
  const items = document.getElementById('shotListItems');
  const category = document.getElementById('shootCategory');
  const notes = document.getElementById('shootShootingNotes');
  if (!slot || !items) return;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h9"/></svg>';

  function current() {
    if (!window.DFGuide || !window.DFGuide.guideOn()) return null;
    if (!ed.canStartFromList(ed.currentShotList)) return null;
    const saved = ed.state.starterLists || {};
    const kind = ed.starterKindFor(category && category.value, saved);
    return kind ? ed.starterList(kind, saved) : null;
  }

  function draw() {
    const list = current();
    const html = list
      ? `<button type="button" class="starter-chip" data-kind="${ed.escapeHtml(list.kind)}">${ICON}Start from the ${ed.escapeHtml((ed.CATEGORY_LABELS[list.kind] || list.kind).toLowerCase())} list</button>`
      : '';
    if (slot.dataset.html === html) return;
    slot.dataset.html = html;
    slot.innerHTML = html;
  }

  slot.addEventListener('click', (e) => {
    if (!e.target.closest('.starter-chip')) return;
    const list = current();
    if (!list) { draw(); return; }
    const out = ed.startFromList(notes ? notes.value : '', list);
    ed.currentShotList.length = 0;
    ed.currentShotList.push(...out.shotList);
    if (notes && out.notes.length <= notes.maxLength) {
      notes.value = out.notes;
      notes.dispatchEvent(new Event('input', { bubbles: true }));
    }
    ed.renderShotList();
    ed.scheduleShootAutosave();
    draw();
    ed.showToast(`Started from the ${(ed.CATEGORY_LABELS[list.kind] || list.kind).toLowerCase()} list. Change anything.`);
  });

  // Redrawn whenever the shot list or the kind changes, wherever from (a
  // shoot opening sets its kind, then draws its shot list).
  const render = ed.renderShotList;
  ed.renderShotList = (...args) => { render(...args); draw(); };
  new MutationObserver(draw).observe(items, { childList: true });
  items.addEventListener('input', draw);
  if (category) category.addEventListener('change', draw);
  ed.drawStarterChip = draw;
  draw();
};
