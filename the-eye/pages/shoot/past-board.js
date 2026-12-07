// PAST MOOD BOARD on a shoot's mood board (Starky, 7 Dec): with someone
// you've shot before, the board from last time. One past shoot with a board:
// it opens in the image viewer. More: a card to pick which, and closing the
// viewer comes back to that card. Which shoots count: components/past-boards.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootPastBoard = function addShootPastBoard(ed) {
  Object.assign(ed, { renderPastBoardButton });
  const btn = document.getElementById('pastMoodboardBtn');
  const who = document.getElementById('pastMoodboardWho');
  const overlay = document.getElementById('pastBoardOverlay');
  const list = document.getElementById('pastBoardList');
  const ask = document.getElementById('pastBoardAsk');
  const norm = n => String(n || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const firstName = n => String(n || '').trim().split(/\s+/)[0];
  let found = []; // [{ shoot, count, cover }], newest first
  let urls = []; // Ref's pages showing, to let go of
  let asked = 0;

  // Their past shoots with something on the board, and how much.
  async function withBoards(shoots) {
    const images = await ed.idbGetManyImages(shoots.map(s => s.id));
    const links = ed.refApi ? await ed.refApi.linksWhere({ toApp: 'the-eye', type: 'moodboard' }).catch(() => []) : [];
    return shoots.map(s => {
      const own = (images.get(s.id) || []).filter(i => i && i.src);
      const pages = links.filter(l => l.toId === s.id && !l.pending).reduce((t, l) => t + (Number(l.pageCount) || 0), 0);
      return { shoot: s, count: own.length + pages, cover: own.length ? own[0].src : '' };
    }).filter(x => x.count > 0);
  }

  // Shown when a talent on this shoot has a past shoot with a board.
  function renderPastBoardButton() {
    const n = ++asked;
    const date = (document.getElementById('shootDate') || {}).value || '';
    const shoots = ed.pastBoardShoots(ed.currentShootId, ed.currentTalents, date, ed.todayStr());
    if (!shoots.length) { found = []; btn.hidden = true; return Promise.resolve(); }
    return withBoards(shoots).then(got => {
      if (n !== asked) return;
      found = got;
      btn.hidden = !got.length;
      if (!got.length) return;
      const names = new Set((got[0].shoot.talents || []).map(t => norm(t && t.name)));
      const t = ed.currentTalents.find(x => names.has(norm(x && x.name)));
      who.textContent = t ? `from last time with ${firstName(t.name)}` : 'from last time';
    }).catch(() => { if (n === asked) btn.hidden = true; });
  }

  async function showBoard(x) {
    urls.forEach(u => URL.revokeObjectURL(u));
    urls = [];
    const boards = ed.refApi ? await ed.refBoardsFor(x.shoot.id, urls).catch(() => []) : [];
    const own = await ed.idbGetImages(x.shoot.id).catch(() => []);
    const pics = [
      ...boards.flatMap(b => b.pages.map(src => ({ src, caption: '' }))),
      ...own.filter(i => i && i.src).map(i => ({ src: i.src, caption: i.caption || '' })),
    ];
    if (!pics.length) { ed.showToast('That board is empty now.'); return; }
    ed.openImageViewer(pics, 0, null, null, false, `${ed.pastBoardWords(x.shoot, 0).name} mood board`);
  }

  function openPicker() {
    const t = ed.currentTalents.find(x => x && ed.hasText(x.name));
    ask.textContent = t ? `Which shoot with ${firstName(t.name)}?` : 'Which shoot?';
    list.innerHTML = found.map((x, i) => {
      const w = ed.pastBoardWords(x.shoot, x.count);
      return `<button type="button" class="past-board-row" data-i="${i}">
        <span class="past-board-thumb">${x.cover ? `<img src="${x.cover}" alt="" />` : ''}</span>
        <span class="past-board-text"><b>${ed.escapeHtml(w.name)}</b><span>${ed.escapeHtml(w.line)}</span></span>
      </button>`;
    }).join('');
    list.querySelectorAll('.past-board-row').forEach(row => {
      row.addEventListener('click', () => showBoard(found[Number(row.dataset.i)]));
    });
    overlay.hidden = false;
  }

  btn.addEventListener('click', () => {
    if (found.length === 1) showBoard(found[0]);
    else if (found.length) openPicker();
  });
  document.getElementById('closePastBoardBtn').addEventListener('click', () => {
    overlay.hidden = true;
    list.innerHTML = '';
    urls.forEach(u => URL.revokeObjectURL(u));
    urls = [];
  });
};
