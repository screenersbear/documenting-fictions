// Compare with the mood board (Starky, 18 Dec). Once the finals are in, a
// light question, asked once a shoot: Yes, compare or Not now. The compare
// page has the board's pictures in one strip on top and the finals in
// another below, each swiping on its own, so any page can sit over any
// final; under them a plain Note, saved as it's typed (shoot.compareNote).
// Not now just closes it: the Compare button stays on the shoot's Final
// images and on its front page (the report its Archive opens), with the
// note under it. Which pictures and when to ask: components/board-compare.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addBoardCompareSheet = function addBoardCompareSheet(ed) {
  const overlay = document.getElementById('boardCompareOverlay');
  const $ = id => document.getElementById(id);
  const esc = s => ed.escapeHtml(s);
  const GAP = 8; // between pictures in a strip (styles/board-compare.css)
  const ARROWS = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 8h16M14 4l4 4-4 4M20 16H4M10 12l-4 4 4 4"/></svg>';
  let open = null; // { shootId, urls }
  let saveTimer = null;

  const shootOf = id => ed.state.shoots.find(s => s.id === id);
  // How many board pictures and finals a shoot has, without drawing them.
  function compareCounts(shootId) {
    const links = ed.refApi ? ed.refApi.linksWhere({ toApp: 'the-eye', type: 'moodboard', toId: shootId }).catch(() => []) : Promise.resolve([]);
    return Promise.all([ed.idbGetImages(shootId).catch(() => []), ed.idbGetImages(ed.finalImagesKey(shootId)).catch(() => []), links])
      .then(([photos, finals, boards]) => ({ board: photos.length + boards.length, finals: finals.length }));
  }

  // ---------- The Compare button and the note ----------
  // On the front page (stage-cards.js, report-cards.js): c is its counts.
  function compareCardHtml(s, c) {
    if (c.video || !ed.canCompare(ed.comparePictures(c.boardList, c.photos).length, c.finalImages)) return '';
    const note = ed.compareNoteOf(s);
    return `<div class="front-card compare-card">${buttonHtml()}
      <span class="compare-note-head">Note</span>
      <p class="compare-note${note ? '' : ' compare-note-none'}">${esc(note || 'None yet. Add one on the compare page.')}</p></div>`;
  }
  function buttonHtml() {
    return `<button type="button" class="compare-btn" data-compare><span class="compare-btn-mark">${ARROWS}</span>
      <span class="compare-btn-words"><span class="compare-btn-big">Compare</span><span>with the mood board</span></span></button>`;
  }
  // Under the Final images on the shoot's own page.
  function drawCompareRow() {
    const row = $('compareRow');
    const shootId = ed.currentShootId;
    if (!row || !shootId) return Promise.resolve();
    return compareCounts(shootId).then((n) => {
      if (shootId !== ed.currentShootId) return;
      const s = shootOf(shootId);
      const show = !!s && !ed.isVideoCategory(s.category) && ed.canCompare(n.board, n.finals);
      row.hidden = !show;
      if (!show) { row.innerHTML = ''; return; }
      const note = ed.compareNoteOf(s);
      row.innerHTML = buttonHtml() + (note ? `<p class="compare-note">${esc(note)}</p>` : '');
    });
  }

  // ---------- The question, once the finals are in ----------
  async function offerBoardCompare(shootId) {
    if (!ed.shootPageOpenOn(shootId)) return;
    const s = shootOf(shootId);
    const n = await compareCounts(shootId);
    if (!ed.compareOfferDue(s, n.board, n.finals) || !ed.shootPageOpenOn(shootId)) return;
    s.compareAsked = true; // asked once; the button stays either way
    ed.saveState();
    const yes = await ed.askConfirm({
      title: 'Compare with the mood board?',
      text: "The board on top, your finals below. It stays on the shoot if you'd rather look later.",
      confirmLabel: 'Yes, compare',
      cancelLabel: 'Not now',
    });
    if (yes) openBoardCompare(shootId);
  }

  // ---------- The compare page ----------
  function stripHtml(srcs, label) {
    return srcs.map((src, i) => `<img src="${esc(src)}" alt="${esc(`${label} ${i + 1}`)}" />`).join('');
  }
  function place(stripId, placeId) {
    const strip = $(stripId);
    const pics = strip.querySelectorAll('img');
    const first = pics[0];
    $(placeId).textContent = ed.stripPlace(first ? ed.stripIndex(strip.scrollLeft, first.offsetWidth, GAP) : 0, pics.length);
  }

  function openBoardCompare(shootId) {
    const s = shootOf(shootId);
    if (!s) return Promise.resolve();
    if (ed.shootPageOpenOn(shootId)) ed.saveShootNow();
    const urls = [];
    const boards = ed.refApi ? ed.refBoardsFor(shootId, urls).catch(() => []) : Promise.resolve([]);
    return Promise.all([boards, ed.idbGetImages(shootId).catch(() => []), ed.idbGetImages(ed.finalImagesKey(shootId)).catch(() => [])])
      .then(([boardList, photos, finals]) => {
        if (open) close();
        open = { shootId, urls };
        $('boardCompareShoot').textContent = ed.shootDisplayName(s);
        $('compareBoardStrip').innerHTML = stripHtml(ed.comparePictures(boardList, photos), 'Mood board');
        $('compareFinalsStrip').innerHTML = stripHtml(finals.map(f => f && f.src).filter(Boolean), 'Final');
        $('compareNote').value = s.compareNote || '';
        overlay.hidden = false;
        $('compareBoardStrip').scrollLeft = 0;
        $('compareFinalsStrip').scrollLeft = 0;
        place('compareBoardStrip', 'compareBoardPlace');
        place('compareFinalsStrip', 'compareFinalsPlace');
      });
  }

  function saveNote() {
    clearTimeout(saveTimer);
    saveTimer = null;
    const s = open && shootOf(open.shootId);
    if (!s) return;
    const note = $('compareNote').value;
    if ((s.compareNote || '') === note) return;
    s.compareNote = note;
    ed.saveState();
  }

  function close() {
    if (!open) return;
    saveNote();
    overlay.hidden = true;
    open.urls.forEach(u => URL.revokeObjectURL(u));
    $('compareBoardStrip').innerHTML = '';
    $('compareFinalsStrip').innerHTML = '';
    open = null;
    ed.drawShootFront();
    drawCompareRow();
  }

  $('compareNote').addEventListener('input', () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNote, 400);
  });
  $('compareBoardStrip').addEventListener('scroll', () => place('compareBoardStrip', 'compareBoardPlace'), { passive: true });
  $('compareFinalsStrip').addEventListener('scroll', () => place('compareFinalsStrip', 'compareFinalsPlace'), { passive: true });
  $('boardCompareCloseBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  // The Compare buttons, wherever they're drawn.
  [$('shootFrontCards'), $('compareRow')].forEach(box => box && box.addEventListener('click', (e) => {
    if (e.target.closest('[data-compare]')) openBoardCompare(ed.currentShootId);
  }));

  Object.assign(ed, { compareCardHtml, drawCompareRow, offerBoardCompare, openBoardCompare });
};
