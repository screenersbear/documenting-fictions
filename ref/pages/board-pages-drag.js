// Moving a board's pages (Starky, 7 Dec: easier than More, Move earlier):
// in the tray's PAGES, press and hold a page for HOLD_MS, then drag it along
// the strip and let go where it should go. The page under the finger shows
// where it lands; the board turns to that page there. Where it lands and the
// move itself: data/board-nav.js.
import { dropIndex, movePage } from '../data/board-nav.js';
import { HOLD_MS } from './board-swap.js';

export function addPageDrag(ed) {
  const box = ed.view.querySelector('[data-tray]');
  let hold = null, drag = null;
  ed.pageDragged = () => !!drag || performance.now() - (ed.pageDropAt || 0) < 400; // the tap that ends a drag isn't one

  const tiles = () => [...box.querySelectorAll('.tray-page')];
  const centres = () => tiles().map((t) => { const r = t.getBoundingClientRect(); return r.left + r.width / 2; });
  const paint = (to) => tiles().forEach((t, i) => {
    t.classList.toggle('page-drop-before', drag && i === to && to < drag.from);
    t.classList.toggle('page-drop-after', drag && i === to && to > drag.from);
  });

  box.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('.tray-page');
    if (!tile || e.button) return;
    clearTimeout(hold?.timer);
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, from: +tile.dataset.goto, tile };
    hold.timer = setTimeout(() => {
      if (!hold) return;
      drag = { from: hold.from, to: hold.from, tile: hold.tile, id: hold.id, x0: hold.x };
      hold = null;
      try { box.setPointerCapture(drag.id); } catch {}
      drag.tile.classList.add('page-lifted');
      box.classList.add('pages-dragging');
      navigator.vibrate?.(10);
    }, HOLD_MS);
  });
  box.addEventListener('pointermove', (e) => {
    if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) { clearTimeout(hold.timer); hold = null; } // a scroll
    if (!drag || e.pointerId !== drag.id) return;
    e.preventDefault();
    drag.tile.style.transform = `translateX(${e.clientX - drag.x0}px)`;
    // Near an end of the strip, it scrolls on.
    const r = box.getBoundingClientRect();
    if (e.clientX < r.left + 30) box.scrollLeft -= 8; else if (e.clientX > r.right - 30) box.scrollLeft += 8;
    drag.to = dropIndex(centres(), e.clientX);
    paint(drag.to);
  });
  const end = (e) => {
    if (hold && e.pointerId === hold.id) { clearTimeout(hold.timer); hold = null; }
    if (!drag || e.pointerId !== drag.id) return;
    const { from, to, tile } = drag;
    drag = null;
    ed.pageDropAt = performance.now();
    tile.classList.remove('page-lifted');
    tile.style.transform = '';
    box.classList.remove('pages-dragging');
    paint(-1);
    const next = e.type === 'pointerup' ? movePage(ed.board.pages, from, to) : null;
    if (!next) return;
    ed.snapshot();
    ed.board.pages = next;
    ed.at = to; ed.sel = -1; ed.tsel = null; ed.closePanel();
    ed.persist(); ed.drawPage(); ed.drawTray();
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  // iOS: once a page is lifted, the finger drags it instead of scrolling the strip.
  box.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  box.addEventListener('contextmenu', (e) => { if (e.target.closest('.tray-page')) e.preventDefault(); });
}
