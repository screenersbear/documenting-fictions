// The order of the tags along a board's tray (Starky, 7 Dec): the tags the
// board was made from (New board's sections) and the ones you've added
// photos from come first, the one used last at the very front, so adding
// more from the same tag needs no scrolling. The board keeps that list
// (board.trayFirst, tag ids, newest first). Only lists (unit tested:
// tests/unit/ref/tray-order.test.mjs).
export const MOST = 30; // tags the board remembers

const ids = (list) => (Array.isArray(list) ? list : []).filter((x) => typeof x === 'string' && x);

// The list with this tag moved (or put) at the front.
export function bumpFirst(first, id) {
  const list = ids(first);
  if (typeof id !== 'string' || !id) return list.slice(0, MOST);
  return [id, ...list.filter((x) => x !== id)].slice(0, MOST);
}

// A new board's list: its sections' tags, in the order they were picked, each once.
export function firstFromSections(sections) {
  const out = [];
  (Array.isArray(sections) ? sections : []).forEach((s) => ids(s && s.tags).forEach((t) => { if (!out.includes(t)) out.push(t); }));
  return out.slice(0, MOST);
}

// The tags (each { id, ... }) in tray order: the board's own first, in its
// order (only ones that still exist), then the rest as they were.
export function trayOrder(tags, first) {
  const list = Array.isArray(tags) ? tags.filter(Boolean) : [];
  const byId = new Map(list.map((t) => [t.id, t]));
  const front = [...new Set(ids(first))].filter((id) => byId.has(id));
  const set = new Set(front);
  return [...front.map((id) => byId.get(id)), ...list.filter((t) => !set.has(t.id))];
}
