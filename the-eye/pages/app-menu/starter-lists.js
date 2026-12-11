// Starter lists, from Options (the guided layer): a row for each kind of
// shoot's list (components/starter-lists.js), and one list to change. Its
// shots a line each (a * in front for a must-have) and its "before the day"
// lines. Save keeps it, Delete this list deletes it for good (it can be
// brought back from its row), and Back to the draft undoes a change. Kept as
// state.starterLists, with The Eye's own data.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addAppMenuStarterLists = function addAppMenuStarterLists(ed) {
  const options = document.getElementById('appMenuOverlay');
  const listsOverlay = document.getElementById('starterListsOverlay');
  const rows = document.getElementById('starterListsRows');
  const oneOverlay = document.getElementById('starterListOverlay');
  const title = document.getElementById('starterListTitle');
  const shotsBox = document.getElementById('starterShotsText');
  const beforeBox = document.getElementById('starterBeforeText');
  const deleteBtn = document.getElementById('starterListDeleteBtn');
  let editing = '';
  const label = kind => ed.CATEGORY_LABELS[kind] || kind;
  const CHEVRON = '<svg class="opt-chevron" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 5 16 12 9 19"/></svg>';

  function sub(item) {
    if (item.deleted) return 'Deleted. Tap to bring the draft back';
    const n = item.list.shots.length;
    return `${n} shot${n === 1 ? '' : 's'}${item.list.changed ? ', yours' : ', a draft'}`;
  }
  function drawRows() {
    rows.innerHTML = ed.starterLists(ed.state.starterLists).map(item => `
      <button type="button" class="opt-row${item.deleted ? ' starter-gone' : ''}" data-kind="${ed.escapeHtml(item.kind)}"><span class="opt-row-words"><span class="opt-row-name">${ed.escapeHtml(label(item.kind))}</span><span class="opt-row-sub">${ed.escapeHtml(sub(item))}</span></span>${CHEVRON}</button>`).join('');
  }
  function save(next) {
    ed.state.starterLists = next;
    ed.saveState();
  }

  function openOne(kind) {
    let list = ed.starterList(kind, ed.state.starterLists);
    if (!list) { // a deleted list, tapped: its draft comes back
      save(ed.resetStarterList(ed.state.starterLists, kind));
      list = ed.starterList(kind, ed.state.starterLists);
      if (!list) { drawRows(); return; }
    }
    editing = kind;
    const words = ed.starterWords(list);
    title.textContent = `${label(kind)} list`;
    shotsBox.value = words.shots;
    beforeBox.value = words.before;
    const draftBtn = document.getElementById('starterListDraftBtn');
    if (draftBtn) draftBtn.remove();
    if (list.changed && ed.STARTER_DRAFTS[kind]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'starter-delete starter-draft';
      btn.id = 'starterListDraftBtn';
      btn.textContent = 'Back to the draft';
      deleteBtn.after(btn);
    }
    listsOverlay.hidden = true;
    oneOverlay.hidden = false;
  }
  function backToLists() {
    oneOverlay.hidden = true;
    drawRows();
    listsOverlay.hidden = false;
  }
  function backToOptions() {
    listsOverlay.hidden = true;
    options.hidden = false;
  }

  document.getElementById('starterListsBtn').addEventListener('click', () => {
    drawRows();
    options.hidden = true;
    listsOverlay.hidden = false;
  });
  rows.addEventListener('click', (e) => {
    const row = e.target.closest('[data-kind]');
    if (row) openOne(row.dataset.kind);
  });
  document.getElementById('starterListSaveBtn').addEventListener('click', () => {
    save(ed.keepStarterList(ed.state.starterLists, editing, ed.starterFromWords(shotsBox.value, beforeBox.value)));
    backToLists();
  });
  deleteBtn.addEventListener('click', () => {
    save(ed.deleteStarterList(ed.state.starterLists, editing));
    backToLists();
  });
  oneOverlay.addEventListener('click', (e) => {
    if (e.target.id === 'starterListDraftBtn') {
      save(ed.resetStarterList(ed.state.starterLists, editing));
      backToLists();
    } else if (e.target === oneOverlay) backToLists();
  });
  document.getElementById('starterListCloseBtn').addEventListener('click', backToLists);
  document.getElementById('starterListsCloseBtn').addEventListener('click', backToOptions);
  listsOverlay.addEventListener('click', (e) => { if (e.target === listsOverlay) backToOptions(); });
};
