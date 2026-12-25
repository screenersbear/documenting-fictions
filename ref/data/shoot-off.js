// A shoot that's postponed or canceled (Starky, 24 Dec). Three places:
//   Incoming: a yes from Rounds whose shoot fell through before its board was
//     started. You say so in Ref, and it's kept on the link (off, offAt).
//     Postponed ones wait under their own heading, canceled ones at the foot.
//   A mood board on no shoot in The Eye yet (25 Dec): said on the board, and
//     kept on it (off, offAt), so it syncs. The board stays, marked.
//   Mood boards and Ideas: a shoot marked so in The Eye. Ref only reads its
//     status and says it on the board's or the idea's flag.
// Only lists and words (unit tested: tests/unit/ref/shoot-off.test.mjs).
import { dayWords } from './client-board.js';

const WORDS = { postponed: 'Postponed', canceled: 'Canceled' };
const EYE = { rescheduled: WORDS.postponed, canceled: WORDS.canceled }; // The Eye's keys

// ---------- A yes in Incoming ----------
// 'postponed', 'canceled', or '' for a shoot that's on.
export const offOf = (link) => (link && Object.hasOwn(WORDS, link.off) ? link.off : '');

// The link, called off at a time. It's tucked away too, so the shelf and the
// slips stop counting it.
export const calledOff = (link, off, now) => ({ ...link, off, offAt: now, tuckedAt: link.tuckedAt || now });

// The link, back on: a slip at the top of Incoming again.
export function backOn(link) {
  const { off, offAt, tuckedAt, ...rest } = link;
  return rest;
}

// The yeses called off, the latest first: { postponed, canceled }.
export function offAsks(links) {
  const when = (l) => String(l.offAt || '');
  const all = (Array.isArray(links) ? links : []).filter((l) => l && l.toApp === 'ref' && l.type === 'new-client' && !l.toId && offOf(l))
    .sort((a, b) => when(b).localeCompare(when(a)));
  return { postponed: all.filter((l) => l.off === 'postponed'), canceled: all.filter((l) => l.off === 'canceled') };
}

// "Postponed 24 Dec", or just the word when there's no day.
export const offLine = (link) => [WORDS[offOf(link)], dayWords(link && link.offAt)].filter(Boolean).join(' ');

// What Rounds is asked to do about it (shared/data/asks.js), or null: a
// canceled shoot takes the yes back there, and one that's on again after
// that gives it back, on the day it was said. A postponed one is still a yes.
export function askFor(link, off) {
  if (!link || !link.fromId || link.fromApp !== 'rounds') return null;
  if (off === 'canceled') return { do: 'shoot-off', personId: link.fromId };
  return offOf(link) === 'canceled' ? { do: 'shoot-on', personId: link.fromId, day: String(link.said || '').slice(0, 10) } : null;
}

// ---------- A mood board on no shoot yet ----------
// The board, its shoot called off at a time.
export const boardOff = (board, off, now) => ({ ...board, off, offAt: now });

// The board, its shoot on: as it was.
export function boardOn(board) {
  const { off, offAt, ...rest } = board;
  return rest;
}

// Its flag: "Shoot postponed", "Shoot canceled", or '' for one that's on.
export const boardOffFlag = (board) => (offOf(board) ? `Shoot ${offOf(board)}` : '');

// Someone's id in Rounds, from the one list of people (shared/data/people.js), or ''.
export function roundsIdOf(record) {
  const sig = ((record && record.sigs) || []).find((s) => String(s).startsWith('rounds:'));
  return sig ? sig.slice('rounds:'.length) : '';
}

// ---------- A shoot in The Eye ----------
// 'Postponed', 'Canceled', or '' for a shoot that's on.
export const shootOff = (shoot) => (shoot && Object.hasOwn(EYE, shoot.status) ? EYE[shoot.status] : '');

// A board's flag for a shoot it's on: "For Ana", or "Canceled: Ana".
export const shootFlag = ({ name, off }) => (off ? `${off}: ${name}` : `For ${name}`);
