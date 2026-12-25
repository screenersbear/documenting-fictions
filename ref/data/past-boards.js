// Past shoots, on Mood boards (Starky, 23 Dec): a board moves there by itself
// once it has been used, so Mood boards keeps to the ones for what's coming.
// Nothing is saved on the board: it's worked out from the shoots it's on
// each time, so sending it to a new shoot brings it back up. Use it again
// makes a fresh copy (components/reuse-sheet.js asks first), and the one from the shoot stays as it was. Only
// lists and words (unit tested: tests/unit/ref/past-boards.test.mjs).
import { SHOT } from './next-time.js';

const list = (v) => (Array.isArray(v) ? v : []);
const isShot = (s) => SHOT.includes(s.status);
// Neither shot nor called off or put away: it still needs its board.
const isComing = (s) => !isShot(s) && !s.archived && s.status !== 'canceled';

// The ids of the boards in Past shoots: on a shoot that's been captured, and
// on none still to come (a new one The Eye hasn't made yet counts as one).
// shoots: as The Eye keeps them; links: the boards sent to them.
export function pastBoardIds(shoots, links) {
  const byId = new Map(list(shoots).filter((s) => s && s.id).map((s) => [s.id, s]));
  const shot = new Set();
  const coming = new Set();
  for (const l of list(links)) {
    if (!l || !l.fromId) continue;
    const s = byId.get(l.toId);
    if (s ? isComing(s) : l.pending) coming.add(l.fromId);
    else if (s && isShot(s)) shot.add(l.fromId);
  }
  return new Set([...shot].filter((id) => !coming.has(id)));
}

// "Red copy", then "Red copy 2" when there's one already.
export function copyName(name, taken) {
  const base = `${String(name || '').trim() || 'Untitled board'} copy`;
  const names = new Set(list(taken));
  if (!names.has(base)) return base;
  let n = 2;
  while (names.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

// A fresh board with the same pages, for a new shoot: a board of its own
// (no id or days yet), and not for the person the last one was for.
export function boardCopy(board, taken) {
  const { id, createdAt, updatedAt, client, fromPdf, off, offAt, ...rest } = board;
  return { ...JSON.parse(JSON.stringify(rest)), name: copyName(board.name, taken) };
}
