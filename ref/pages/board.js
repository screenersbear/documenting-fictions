// A board's pages: swipe to turn, tap a spot, pull a photo in from the tray.
// This file draws the board and its tray; touching the page, the text boxes
// and the tools bar's sheets are in the board-*.js files beside it. As in
// Layouts (Starky, 21 Nov): ADD A PAGE beside the board's name, an x on the
// page to delete it, + PHOTOS at the start of the tray (from the phone,
// into the notebook too), and Export (images or a PDF). The tray's PAGES
// shows every page; hold one and drag it to move it (board-pages-drag.js).
import * as db from '../data/db.js';
import { showBoard } from './showboard.js';
import { lib, photosIn, thumbUrl, sortList, photoById, boardOnlyOf, SPECIAL } from '../data/library.js';
import { pageTiles, pageOf, trayStart } from '../data/board-nav.js';
import { trayOrder, bumpFirst } from '../data/tray-order.js';
import { pageSize } from '../data/page-size.js';
import { returnFor } from '../data/eye-return.js';
import { renderPage, pageTemplate } from '../components/board-page.js';
import { keepUp } from '../data/sendshoot.js';
import { promptSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { ICONS } from '../components/icons.js';
import { shortBandHtml, FULL } from '../components/band.js';
import { esc, clamp, debounce } from '../components/util.js';
import { addTouch } from './board-touch.js';
import { addTools } from './board-tools.js';
import { addTextBoxes } from './board-text.js';
import { addExport } from './board-export.js';
import { addFromPhone, BOARD_TRAY } from './board-phone.js';
import { addPageDrag } from './board-pages-drag.js';
import { showBoardPitch } from '../components/board-pitch.js';
import { showBoardOff } from './board-off.js';
import { addReady } from './board-ready.js';
import { labelOf } from '../data/page-labels.js';

const session = () => { try { return window.sessionStorage; } catch { return null; } };

// The board on screen, and the page to open one at when sync draws it again.
let onScreen = null;
let backTo = null;
export function stayOnPage() { if (onScreen) backTo = { id: onScreen.board.id, at: onScreen.at }; }

export async function boardScreen(view, id) {
  const ed = { view }; // what this screen's parts share (see the files it adds)
  Object.assign(ed, { drawPage, drawTray, goTo });
  let board = await db.getBoard(id); ed.board = board;
  if (!board) { location.hash = '#/boards'; return () => {}; }
  ed.at = backTo && backTo.id === id ? Math.min(backTo.at, board.pages.length - 1) : 0; backTo = null; onScreen = ed;
  ed.sel = -1; let tray = trayStart(board); let destroyed = false; let drawToken = 0;
  ed.tsel = null; ed.panel = null; ed.lastTap = null; // the text box picked ('main' or a note's index), its menu
  const undo = []; ed.undo = undo;
  // Saved only when something on it changed: leaving, or being drawn again by
  // sync, used to save the board as it was over a newer copy from another device (22 Dec).
  let unsaved = false;
  const save = debounce(() => { unsaved = false; return db.saveBoard(board).then((b) => { board.updatedAt = b.updatedAt; }); }, 300);
  const persist = () => { unsaved = true; save(); }; ed.persist = persist;
  persist.flush = () => (unsaved ? save.flush() : undefined);
  const snapshot = () => { undo.push(JSON.stringify(board.pages)); if (undo.length > 40) undo.shift(); paintUndo(); }; ed.snapshot = snapshot;
  const page = () => board.pages[ed.at]; ed.page = page;
  const asOpened = JSON.stringify([board.name, board.pages]); // to tell, on leaving, whether it changed

  // Round 2 (08-board-editor): the short band with Back and Full screen, the
  // board's name (tap to rename) and the page, the tray, the labelled tools.
  const tool = (t, icon, label) => `<button type="button" class="tool" data-t="${t}">${ICONS[icon]}<span>${label}</span></button>`;
  // Opened from a shoot's Open in Ref: Back goes back to that shoot (Starky, 21 Nov).
  const eyeShoot = returnFor(session(), board.id);
  ed.eyeShoot = eyeShoot;
  const back = eyeShoot && window.DFData && window.DFData.notebookUrl('the-eye', { shoot: eyeShoot });
  view.innerHTML = `
    <div class="screen editor">
      ${shortBandHtml({ name: back ? 'The Eye' : 'Mood boards', back: back || '#/boards', backLabel: back ? 'Back to The Eye' : 'Back to mood boards', end: { label: 'Full screen', attr: 'data-show', svg: FULL } })}
      <div class="board-head">
        <button type="button" class="board-name" data-rename></button>
        <span class="count" data-at></span>
        <button type="button" class="ed-add" data-add>${ICONS.plus}Add a page</button>
      </div>
      <p class="board-off" data-off hidden></p>
      <p class="board-pitch" data-pitch hidden></p>
      <div class="stage" data-stage></div>
      <div class="tpanel" data-tpanel hidden></div>
      <div class="tray-box" data-tray-box>
        <div class="tray-head" data-tray-head></div>
        <div class="tray-row">
          <button type="button" class="tray-add" data-tray-add>${ICONS.plus}<span>Photos</span></button>
          <div class="tray" data-tray></div>
        </div>
      </div>
      <nav class="tools" aria-label="Page tools">
        ${tool('layout', 'layout', 'Layout')}${tool('text', 'text', 'Text')}${tool('undo', 'undo', 'Undo')}${tool('more', 'more', 'More')}${tool('export', 'download', 'Export')}
      </nav>
    </div>`;
  const stage = view.querySelector('[data-stage]'); ed.stage = stage;
  const paintUndo = () => { view.querySelector('[data-t=undo]').disabled = !undo.length; }; ed.paintUndo = paintUndo;

  async function drawPage(turn = 0) {
    const token = ++drawToken;
    view.querySelector('[data-rename]').textContent = board.name;
    const label = labelOf(page());
    view.querySelector('[data-at]').textContent = `Page ${ed.at + 1} of ${board.pages.length}${label ? ` · ${label.name}` : ''}`;
    const el = await renderPage(board, page(), { selected: ed.sel, editing: true, mainHint: ed.tsel === 'main' });
    if (token !== drawToken || destroyed) return;
    fit(el);
    // The x on the page's top left corner: delete this page (not the last one).
    if (board.pages.length > 1) {
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'page-x'; del.setAttribute('aria-label', `Delete page ${ed.at + 1}`); del.innerHTML = ICONS.x;
      el.append(del);
    }
    if (ed.sel >= 0 && page().images[ed.sel]) {
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'slot-x'; x.setAttribute('aria-label', 'Take this photo off the page'); x.innerHTML = ICONS.x;
      // On the spot's top right corner, half off the photo, so it covers little of it.
      const spot = el.querySelector(`.slot[data-index="${ed.sel}"]`).style;
      Object.assign(x.style, { left: `min(calc(${spot.left} + ${spot.width}), calc(100% - 16px))`, top: `max(${spot.top}, 16px)` });
      el.append(x);
    }
    stage.replaceChildren(el);
    ed.paintTsel(el);
    if (turn) { el.classList.add(turn > 0 ? 'turn-next' : 'turn-back'); }
  }
  // As big as the space allows, keeping the page's shape.
  function fit(el) {
    const s = pageSize(board, page());
    const k = Math.min(stage.clientWidth / s.W, stage.clientHeight / s.H);
    el.style.width = `${Math.floor(s.W * k)}px`;
  }
  // PAGES first (user, 11-20): the board's own pages in order, each tapped
  // to go to it; then where the photos come from: the tags this board was
  // made from or took photos from first, the last used at the front (7 Dec).
  function drawTray() {
    const own = boardOnlyOf(board.id); // brought in for this board only (board-phone.js)
    const sources = [{ id: 'pages', name: 'Pages' }, ...(own.length ? [{ id: BOARD_TRAY, name: 'This board' }] : []), { id: 'all', name: 'All' }, ...trayOrder([SPECIAL[0], SPECIAL[1], ...lib.folders], board.trayFirst)];
    view.querySelector('[data-tray-head]').innerHTML = sources.map((f) => `<button type="button" class="chip${tray === f.id ? ' on' : ''}" data-source="${esc(f.id)}">${esc(f.name)}</button>`).join('');
    view.querySelector('[data-tray-add]').hidden = tray === 'pages';
    if (tray === 'pages') return drawPages();
    const list = sortList(tray === BOARD_TRAY ? own : photosIn(tray), 'newest');
    const onPage = new Set(page().images.filter(Boolean).map((x) => x.id));
    view.querySelector('[data-tray]').innerHTML = list.length
      ? list.map((p) => `<button type="button" class="tray-photo${onPage.has(p.id) ? ' used' : ''}" data-photo="${esc(p.id)}" aria-label="${esc(p.name)}"><img src="${thumbUrl(p)}" alt="" loading="lazy" draggable="false" /></button>`).join('')
      : '<p class="note">No photos here yet.</p>';
  }

  function drawPages() {
    const box = view.querySelector('[data-tray]');
    // Every page, photo or not, so any can be held and dragged to move it (7 Dec).
    const list = pageTiles(board.pages).map((t) => ({ ...t, photo: t.id && photoById(t.id) }));
    box.innerHTML = list.map((t) => `<button type="button" class="tray-photo tray-page${t.page === ed.at + 1 ? ' on' : ''}${t.photo ? '' : ' blank'}" data-goto="${t.page - 1}" aria-label="Page ${t.page}">${t.photo ? `<img src="${thumbUrl(t.photo)}" alt="" loading="lazy" draggable="false" />` : ''}<span class="tray-num">${t.page}</span></button>`).join('');
    box.querySelector('.tray-page.on')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }

  function goTo(n, dir) {
    n = clamp(n, 0, board.pages.length - 1);
    if (n === ed.at) return;
    ed.at = n; ed.sel = -1; ed.tsel = null; ed.closePanel();
    drawPage(dir);
    drawTray();
  }

  function place(photoId) {
    const t = pageTemplate(board, page());
    let spot = ed.sel;
    if (spot < 0) { for (let i = 0; i < t.slots.length; i++) if (!page().images[i]) { spot = i; break; } }
    if (spot < 0) {
      // Every spot is full: a photo that's on another page goes to that page.
      const on = pageOf(board.pages, photoId, ed.at);
      if (on >= 0 && on !== ed.at) { goTo(on, on > ed.at ? 1 : -1); return; }
      toast('Every spot has a photo. Tap one on the page, then a photo here to swap it');
      return;
    }
    snapshot();
    while (page().images.length <= spot) page().images.push(null);
    page().images[spot] = { id: photoId };
    if (lib.folders.some((f) => f.id === tray)) { // a tag of yours: to the front of the tray
      const was = (board.trayFirst || [])[0];
      board.trayFirst = bumpFirst(board.trayFirst, tray);
      if (was !== tray) view.querySelector('[data-tray-head]').scrollTo?.({ left: 0, behavior: 'smooth' });
    }
    persist();
    drawPage();
    drawTray();
  }
  addTouch(ed);
  addTools(ed);
  addTextBoxes(ed);
  addExport(ed);
  addReady(ed);
  addFromPhone(ed);
  addPageDrag(ed);
  ed.setTray = (id) => { tray = id; drawTray(); };

  view.querySelector('.tools').addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]');
    if (!b) return;
    const k = b.dataset.t;
    if (k === 'layout') ed.layoutSheet();
    else if (k === 'text') ed.textSheet();
    else if (k === 'more') ed.moreSheet();
    else if (k === 'export') ed.exportBoard();
    else if (k === 'undo' && undo.length) {
      board.pages = JSON.parse(undo.pop());
      ed.at = Math.min(ed.at, board.pages.length - 1);
      ed.sel = -1; ed.tsel = null; ed.closePanel();
      paintUndo(); persist(); drawPage(); drawTray();
    }
  });
  // The whole board full screen; leaving it comes back on the page you ended on.
  view.querySelector('[data-show]').addEventListener('click', () => {
    persist.flush();
    showBoard(board, ed.at, (n) => { if (!destroyed && n !== ed.at) goTo(n, n > ed.at ? 1 : -1); });
  });
  view.querySelector('[data-add]').addEventListener('click', () => ed.addPage());
  view.querySelector('[data-tray-add]').addEventListener('click', () => ed.fromPhone());
  view.querySelector('[data-tray-head]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-source]');
    if (b) { tray = b.dataset.source; drawTray(); }
  });
  view.querySelector('[data-tray]').addEventListener('click', (e) => {
    const to = e.target.closest('[data-goto]');
    if (to && ed.pageDragged()) return;
    if (to) { const n = +to.dataset.goto; goTo(n, n > ed.at ? 1 : -1); return; }
    const b = e.target.closest('[data-photo]');
    if (b) place(b.dataset.photo);
  });
  view.querySelector('[data-rename]').addEventListener('click', async () => {
    const name = await promptSheet({ title: 'Rename board', value: board.name });
    if (name) { board.name = name; board.fromPdf = false; persist(); drawPage(); }
  });
  const onResize = () => { const el = stage.querySelector('.page'); if (el) fit(el); };
  window.addEventListener('ref-layout', onResize);

  const showOff = () => showBoardOff(view.querySelector('[data-off]'), board).then(() => { if (!destroyed) onResize(); }); ed.showOff = showOff;
  paintUndo();
  await drawPage();
  showOff();
  drawTray();
  showBoardPitch(view.querySelector('[data-pitch]'), board.id, eyeShoot).then(() => { if (!destroyed) onResize(); });
  // Leaving a board that changed: a shoot it was sent to gets its pages drawn again.
  return () => {
    destroyed = true;
    if (onScreen === ed) onScreen = null;
    const changed = JSON.stringify([board.name, board.pages]) !== asOpened;
    Promise.resolve(persist.flush()).then(() => { if (changed) keepUp(board.id); });
    window.removeEventListener('ref-layout', onResize);
  };
}
