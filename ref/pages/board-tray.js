// The tray under a board's page (beside it on a computer): where the photos
// come from, then the photos, or the board's own pages. The photos are drawn a
// part at a time as you scroll, and turning the page leaves them where they
// are (1 Jan: drawing all 5,000 again made every turn lag).
import { lib, photosIn, thumbUrl, sortList, photoById, boardOnlyOf, SPECIAL } from '../data/library.js';
import { pageTiles, trayStart } from '../data/board-nav.js';
import { trayOrder } from '../data/tray-order.js';
import { partsFor, samePhotos, PART } from '../data/tray-parts.js';
import { esc } from '../components/util.js';
import { BOARD_TRAY } from './board-phone.js';

export function addTray(ed) {
  const head = ed.view.querySelector('[data-tray-head]'), box = ed.view.querySelector('[data-tray]');
  const add = ed.view.querySelector('[data-tray-add]');
  ed.tray = trayStart(ed.board);
  let shown = null; // the photos in the tray: { tray, list, drawn }, or null while it has the pages
  Object.assign(ed, { drawTray, trayTurned, setTray: (id) => { ed.tray = id; drawTray(); } });

  // PAGES first (user, 11-20): the board's own pages in order, each tapped
  // to go to it; then where the photos come from: the tags this board was
  // made from or took photos from first, the last used at the front (7 Dec).
  function drawTray() {
    const own = boardOnlyOf(ed.board.id); // brought in for this board only (board-phone.js)
    const sources = [{ id: 'pages', name: 'Pages' }, ...(own.length ? [{ id: BOARD_TRAY, name: 'This board' }] : []), { id: 'all', name: 'All' }, ...trayOrder([SPECIAL[0], SPECIAL[1], ...lib.folders], ed.board.trayFirst)];
    head.innerHTML = sources.map((f) => `<button type="button" class="chip${ed.tray === f.id ? ' on' : ''}" data-source="${esc(f.id)}">${esc(f.name)}</button>`).join('');
    add.hidden = ed.tray === 'pages';
    if (ed.tray === 'pages') return drawPages();
    drawPhotos(sortList(ed.tray === BOARD_TRAY ? own : photosIn(ed.tray), 'newest'));
  }
  // After a turn: the same tray, with the new page's own tile or photos marked.
  function trayTurned() {
    if (ed.tray === 'pages') drawPages(); else markUsed();
  }

  // ---- The photos ----
  const onPage = () => new Set(ed.page().images.filter(Boolean).map((x) => x.id));
  const tile = (p, used) => `<button type="button" class="tray-photo${used.has(p.id) ? ' used' : ''}" data-photo="${esc(p.id)}" aria-label="${esc(p.name)}"><img src="${thumbUrl(p)}" alt="" loading="lazy" draggable="false" /></button>`;
  function markUsed() {
    const used = onPage();
    for (const b of box.children) if (b.dataset.photo) b.classList.toggle('used', used.has(b.dataset.photo));
  }
  function drawPhotos(list) {
    const same = shown?.tray === ed.tray;
    if (same && samePhotos(shown.list, list)) return markUsed();
    const drawn = partsFor(list.length, same ? shown.drawn : 0); // as far as it was scrolled
    const used = onPage();
    shown = { tray: ed.tray, list, drawn };
    box.innerHTML = list.length ? list.slice(0, drawn).map((p) => tile(p, used)).join('') : '<p class="note">No photos here yet.</p>';
    if (!same) box.scrollLeft = 0;
    watchEnd();
  }
  // The next part, well before the last photo drawn comes into view.
  const near = new IntersectionObserver((seen) => {
    if (!shown || !seen.some((e) => e.isIntersecting)) return;
    const from = shown.drawn, used = onPage();
    shown.drawn = partsFor(shown.list.length, from + 1);
    box.insertAdjacentHTML('beforeend', shown.list.slice(from, shown.drawn).map((p) => tile(p, used)).join(''));
    watchEnd();
  });
  function watchEnd() {
    near.disconnect();
    if (shown && shown.drawn < shown.list.length) [...box.children].slice(-PART / 2).forEach((b) => near.observe(b));
  }

  // ---- The pages ----
  function drawPages() {
    shown = null;
    near.disconnect();
    // Every page, photo or not, so any can be held and dragged to move it (7 Dec).
    const list = pageTiles(ed.board.pages).map((t) => ({ ...t, photo: t.id && photoById(t.id) }));
    box.innerHTML = list.map((t) => `<button type="button" class="tray-photo tray-page${t.page === ed.at + 1 ? ' on' : ''}${t.photo ? '' : ' blank'}" data-goto="${t.page - 1}" aria-label="Page ${t.page}">${t.photo ? `<img src="${thumbUrl(t.photo)}" alt="" loading="lazy" draggable="false" />` : ''}<span class="tray-num">${t.page}</span></button>`).join('');
    box.querySelector('.tray-page.on')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }
}
