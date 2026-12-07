// Press and hold a photo on a board's page, then drag it onto another spot
// to swap the two (or move it to an empty one) (Starky, 7 Dec). Held still
// for HOLD_MS, the photo lifts: a copy follows the finger and the spot under
// it is ringed. Let go on a spot to swap; anywhere else, nothing changes.
// board-touch.js hands the finger over; the swap itself is data/board-nav.js.
import { swapSpots } from '../data/board-nav.js';
import { pageTemplate } from '../components/board-page.js';

export const HOLD_MS = 420;

export function addSwap(ed) {
  let hold = null; // { timer, from, x, y } while the finger waits
  let lift = null; // { from, ghost, over } once the photo is lifted

  const slotAt = (x, y) => document.elementsFromPoint(x, y).find((el) => el.classList?.contains('slot') && ed.stage.contains(el));
  const mark = (slot) => {
    ed.stage.querySelectorAll('.slot.swap-over').forEach((s) => s.classList.remove('swap-over'));
    if (slot) slot.classList.add('swap-over');
  };

  // The finger went down on a spot: with a photo, wait to see if it's held.
  function start(e, slot) {
    cancel();
    const from = slot ? +slot.dataset.index : -1;
    if (from < 0 || !ed.page().images[from]) return;
    hold = { from, x: e.clientX, y: e.clientY, timer: setTimeout(() => lifted(slot), HOLD_MS) };
  }
  function lifted(slot) {
    const h = hold;
    hold = null;
    if (!h || !slot.isConnected) return;
    const r = slot.getBoundingClientRect();
    const ghost = slot.cloneNode(true);
    ghost.className = 'swap-ghost';
    Object.assign(ghost.style, { left: '0px', top: '0px', width: `${r.width}px`, height: `${r.height}px` });
    document.body.append(ghost);
    slot.classList.add('swap-from');
    lift = { from: h.from, ghost, dx: h.x - r.left, dy: h.y - r.top, over: -1 };
    follow(h.x, h.y);
    navigator.vibrate?.(10);
  }
  function follow(x, y) {
    lift.ghost.style.transform = `translate3d(${x - lift.dx}px, ${y - lift.dy}px, 0) scale(.92)`;
    const s = slotAt(x, y);
    lift.over = s ? +s.dataset.index : -1;
    mark(s && lift.over !== lift.from ? s : null);
  }

  // Each move: true while this has the finger (then the page does nothing else).
  function move(e) {
    if (lift) { follow(e.clientX, e.clientY); return true; }
    if (hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) cancel(); // a drag, not a hold
    return false;
  }
  // The finger is up: true if this used it.
  function end(e) {
    if (hold) { cancel(); return false; }
    if (!lift) return false;
    const { from, over } = lift;
    const used = e.type === 'pointerup';
    cancel();
    const t = pageTemplate(ed.board, ed.page());
    const next = used ? swapSpots(ed.page().images, from, over, t.slots.length) : null;
    if (next) {
      ed.snapshot();
      ed.page().images = next;
      ed.sel = -1;
      ed.persist();
      ed.drawTray();
    }
    ed.drawPage();
    return true;
  }
  function cancel() {
    if (hold) clearTimeout(hold.timer);
    hold = null;
    if (lift) { lift.ghost.remove(); lift = null; }
    mark(null);
    ed.stage.querySelectorAll('.slot.swap-from').forEach((s) => s.classList.remove('swap-from'));
  }
  return { start, move, end, cancel, holding: () => !!lift };
}
