// Getting around a board's pages (user, 11-20): its pages in order for the
// tray's PAGES, which page a photo is on, and when a swipe turns the page.
// Only words and lists (unit tested: tests/unit/ref/board-nav.test.mjs).

// One for each page with a photo on it, first page first: the page's first
// photo and the page's number (from 1).
export function pageThumbs(pages) {
  const out = [];
  (Array.isArray(pages) ? pages : []).forEach((p, i) => {
    const first = (p && Array.isArray(p.images) ? p.images : []).find((x) => x && x.id);
    if (first) out.push({ id: first.id, page: i + 1 });
  });
  return out;
}

// The page a photo is on (from 0), the nearest after `from` first, then
// from the start; -1 when it's on none.
export function pageOf(pages, id, from = -1) {
  const list = Array.isArray(pages) ? pages : [];
  const has = (p) => !!p && Array.isArray(p.images) && p.images.some((x) => x && x.id === id);
  for (let i = from + 1; i < list.length; i++) if (has(list[i])) return i;
  for (let i = 0; i <= Math.min(from, list.length - 1); i++) if (has(list[i])) return i;
  return -1;
}

// Where the tray starts: a board brought in (from a PDF or photos) on its
// pages, any other on All.
export const trayStart = (board) => (board && (board.fromPdf || board.shape === 'own') ? 'pages' : 'all');

// A drag on a picked photo turns the page when it goes more sideways than
// up or down and the photo has no room to move sideways in its spot (a PDF's
// page fills its spot), so it couldn't be a crop.
export function swipeTurns(dx, dy, spareX, width = 0) {
  if (![dx, dy, spareX].every(Number.isFinite)) return false;
  // Room under half a pixel, or under 1% of a big spot (a page on a monitor
  // can come out a few pixels over by rounding), is no room.
  const room = Math.max(0.5, (Number.isFinite(width) ? width : 0) / 100);
  return Math.abs(dx) > Math.abs(dy) && spareX <= room;
}

// Press, hold and drag a photo onto another spot (Starky, 7 Dec): the two
// spots trade photos, or the photo moves to an empty one. Each photo starts
// centred in its new spot (the old crop was for the other spot's shape). A
// new list, or null when nothing changes (same spot, no photo, a spot not on
// the page).
export function swapSpots(images, from, to, slots = Infinity) {
  const list = Array.isArray(images) ? images : [];
  const ok = (i) => Number.isInteger(i) && i >= 0 && i < slots;
  if (!ok(from) || !ok(to) || from === to || !list[from]) return null;
  const out = list.slice();
  while (out.length <= Math.max(from, to)) out.push(null);
  const fresh = (x) => (x ? { id: x.id } : null);
  [out[from], out[to]] = [fresh(out[to]), fresh(out[from])];
  return out;
}

// Every page for the tray's PAGES, in order, so each can be dragged (Starky,
// 7 Dec): its first photo's id (null for a page with none) and its number.
export function pageTiles(pages) {
  return (Array.isArray(pages) ? pages : []).map((p, i) => {
    const first = (p && Array.isArray(p.images) ? p.images : []).find((x) => x && x.id);
    return { id: first ? first.id : null, page: i + 1 };
  });
}

// Where a page dragged along the strip lands: the tiles' centres (px, in
// order) and where the finger is. The page's new place, from 0.
export function dropIndex(centres, x) {
  const list = Array.isArray(centres) ? centres.filter(Number.isFinite) : [];
  if (!list.length || !Number.isFinite(x)) return 0;
  const n = list.findIndex((c) => x < c);
  return n < 0 ? list.length - 1 : n;
}

// The pages with one moved from `from` to `to` (both from 0), as a new
// list; null when nothing moves.
export function movePage(pages, from, to) {
  const list = Array.isArray(pages) ? pages : [];
  const ok = (i) => Number.isInteger(i) && i >= 0 && i < list.length;
  if (!ok(from) || !ok(to) || from === to) return null;
  const out = list.slice();
  const [p] = out.splice(from, 1);
  out.splice(to, 0, p);
  return out;
}
