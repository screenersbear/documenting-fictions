// Start a shoot for them (Starky, 18 Dec). On a mood board for someone with
// no shoot coming, a button makes them a shoot in The Eye with the board on
// it, and Ref stays open. Ref can't write The Eye's shoots, so it draws the
// board and leaves a link asking for one (makeShoot); The Eye makes the
// shoot the next time it opens (the-eye/components/board-shoot.js): named
// for the board, with them as its talent. Plain lists and words, no
// storage (unit tested: tests/unit/ref/start-shoot.test.mjs);
// pages/start-shoot.js does the drawing and saving.
import { offOf } from './shoot-off.js';

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const list = (v) => (Array.isArray(v) ? v : []);

// Whether a shoot is already asked for from this board, waiting on The Eye.
export const shootWaitingFor = (links, boardId) => list(links).some((l) => l && l.fromId === boardId && l.makeShoot === true && l.pending === true);

// Whether the board can start one: it's for someone (a name) and has
// pages, it's on no shoot (onShoots: the shoots it's on), none
// is waiting for it, they have no shoot coming (coming), and it wasn't
// postponed or canceled (data/shoot-off.js).
export function canStartShoot(board, { onShoots, waiting, coming } = {}) {
  const c = board && board.client;
  return !!(c && text(c.name) && list(board.pages).length && !list(onShoots).length && !waiting && !coming && !offOf(board));
}

// The link: as Send to shoot's (data/sendshoot.js), but waiting for The Eye
// to make the shoot. about: the drawn board's { pageCount, photoCount };
// drawnOf: its key; client: who it's for; now: the time, as ISO words.
export function startShootLink(board, about, drawnOf, client, now) {
  return {
    fromApp: 'ref', fromId: board.id, toApp: 'the-eye', toId: null, type: 'moodboard',
    name: board.name, pageCount: about.pageCount, photoCount: about.photoCount,
    drawnAt: now, drawnOf, frozenAt: null, importedAt: null, pending: true, makeShoot: true,
    client,
  };
}

// What Ref says once it's asked: "A shoot for Ana is waiting in The Eye. …"
export function startedWords(board) {
  const first = text(board && board.client && board.client.name).split(/\s+/)[0] || 'them';
  return `A shoot for ${first} is waiting in The Eye. It's on your shoots the next time you open it.`;
}
