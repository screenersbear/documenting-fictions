// Notes from Claude, looked at (components/claude-inbox.js): the lines
// waiting, each ticked, under its shoot's name and day. ADD THE TICKED puts
// the ticked ones on their shoots and skips the rest; either way they come
// off Claude's file at the next sync. Closing without deciding keeps them.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addClaudeInboxSheet = function addClaudeInboxSheet(ed) {
  Object.assign(ed, { openClaudeInbox });
  const overlay = document.getElementById('claudeInboxOverlay');
  const list = document.getElementById('claudeInboxList');
  let shown = [];

  // Only lines whose shoot is here; the others wait for it.
  const ready = () => ed.claudeInboxWaiting.filter(w => w.shoot && ed.state.shoots.some(s => s.id === w.shoot.id));

  function openClaudeInbox() {
    // A shoot's page left open would save its own copy over these.
    if (!ed.shootModalOverlay.hidden) ed.closeShootModal();
    shown = ready();
    if (!shown.length) return;
    list.innerHTML = shown.map((w, i) => {
      const shoot = ed.state.shoots.find(s => s.id === w.shoot.id);
      const where = ed.metaLine([ed.shootDisplayName(shoot), shoot.date ? ed.rowDate(shoot.date, ed.todayStr(), true) : '']);
      const from = typeof w.entry.from === 'string' && w.entry.from.trim() ? ` · from ${w.entry.from.trim()}` : '';
      return `<label class="checkbox-row claude-inbox-line"><input type="checkbox" data-idx="${i}" checked />
        <span class="claude-inbox-words"><span class="claude-inbox-where">${ed.escapeHtml(where + from)}</span><span class="claude-inbox-what">${ed.escapeHtml(ed.claudeInboxWords(w.entry))}</span></span></label>`;
    }).join('');
    overlay.hidden = false;
  }

  function close() { overlay.hidden = true; }

  // A board's files onto the shoot's mood board, as ADD does: photos made
  // smaller, each page of a PDF a photo. How many couldn't be fetched.
  async function addBoardFiles(shootId, paths) {
    let missed = 0;
    const photos = [];
    for (const path of paths) {
      try {
        const file = await ed.claudeInboxFile(path);
        if (!file) { missed++; continue; }
        if (ed.isPdfFile(file)) (await ed.pdfToPhotos(file, () => {})).forEach(src => photos.push({ src, caption: '', pdf: file.name }));
        else photos.push({ src: await ed.resizeImageFile(file, 1280, 0.72), caption: '' });
      } catch (err) { missed++; }
    }
    if (photos.length) {
      const existing = await ed.idbGetImages(shootId);
      await ed.idbSetImages(shootId, existing.concat(photos));
      ed.onShootImagesChanged(shootId, { board: true });
    }
    return missed;
  }

  document.getElementById('claudeInboxAddBtn').addEventListener('click', async () => {
    const ticked = [...list.querySelectorAll('input[type="checkbox"]')].filter(b => b.checked).map(b => shown[Number(b.dataset.idx)]);
    const boards = [];
    ticked.forEach((w) => {
      const shoot = ed.state.shoots.find(s => s.id === w.shoot.id);
      if (!shoot) return;
      const files = ed.applyClaudeInboxEntry(shoot, w.entry, ed.uid);
      if (files.length) boards.push([shoot.id, files]);
    });
    ed.claudeInboxDone(shown.map(w => w.entry.id));
    close();
    if (ticked.length) { ed.saveState(); ed.renderAll(); }
    const skipped = shown.length - ticked.length;
    ed.showToast(ticked.length ? `Added ${ticked.length} from Claude${skipped ? `, skipped ${skipped}` : ''}` : `Skipped ${skipped} from Claude`);
    let missed = 0;
    for (const [id, files] of boards) missed += await addBoardFiles(id, files).catch(() => files.length);
    if (boards.length) ed.renderAll();
    if (missed) ed.showNoticeToast(`${missed === 1 ? "A mood board file from Claude wasn't" : `${missed} mood board files from Claude weren't`} in the sync repository, so ${missed === 1 ? "it wasn't" : "they weren't"} added.`, 5000);
  });
  document.getElementById('claudeInboxCloseBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
};
