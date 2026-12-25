// A board for someone goes on their next shoot in The Eye by itself (round
// 2, connect/11). New board's WHO IT'S FOR keeps the person on the board
// (board.client: name, handle, personId). If they have a shoot coming, the
// board is drawn and put on it, just as Send to shoot does (then it keeps up
// with changes the same way, data/sendshoot.js). If they have none, it waits
// on them (client.waiting) and goes on once a shoot with them is made, the
// next time Ref opens: only Ref can draw a board's pages. No empty shoots are
// made for it. Who's on a shoot: The Eye's talent and team, found in the one
// list of people (shared/data/people.js). A board from a yes in Rounds goes the
// same way (24 Dec): whoever it's for is found by their name and handle, since
// a person's id there is each device's own.
import * as db from './db.js';
import { drawBoard, boardKey, notHereYet } from './sendshoot.js';
import { boardClient } from './client-board.js';
import { nextShootFor, clientId, waits, shotSince } from './next-time.js';
import { boardOn } from './shoot-off.js';
import { eyeShoots } from './eye-shoots.js';

const D = () => window.DFData;

// on(shoot): the ids of the people on it, from the list as it is now.
export async function peopleOn(list = null) {
  const records = list || await D().peopleAll();
  return (s) => D().shootPeople(s).map((f) => D().findPerson(records, f)).filter(Boolean).map((r) => r.id);
}

// The shoot the board would go on now (null for none).
export const shootFor = (personId, on) => nextShootFor(eyeShoots().shoots, on, personId, D().todayStr());

// Puts the board on that shoot (once: a shoot that has it already keeps it).
export async function attachTo(board, shoot) {
  const had = await D().linksWhere({ fromApp: 'ref', fromId: board.id, toApp: 'the-eye', toId: shoot.id, type: 'moodboard' });
  if (had.length) return;
  const drawn = await drawBoard(board);
  await D().saveLink({
    fromApp: 'ref', fromId: board.id, toApp: 'the-eye', toId: shoot.id, type: 'moodboard',
    name: board.name, pageCount: drawn.about.pageCount, photoCount: drawn.about.photoCount,
    drawnAt: D().nowIso(), drawnOf: boardKey(board), frozenAt: null, importedAt: null, pending: false,
    client: boardClient(board),
  }, drawn.pictures);
}

// Notes on the board, as it is now (it may have been changed meanwhile),
// whether it's waiting (on a shoot now, one postponed is on again); a board
// since deleted is left gone.
async function markWaiting(id, waiting) {
  const now = await db.getBoard(id);
  if (now && now.client) await db.keepBoard({ ...(waiting ? now : boardOn(now)), client: { ...now.client, waiting } });
}

// A new board for someone, just saved (waiting when they had no shoot): on
// their shoot now. Resolves the shoot, or null when it waits.
export async function placeBoard(board, shoot) {
  if (!shoot) return null;
  try {
    await attachTo(board, shoot);
    return shoot;
  } catch (e) {
    console.error(e); // couldn't be drawn: it waits, and goes on next time
    await markWaiting(board.id, true);
    return null;
  }
}

// Boards waiting on someone go on their shoot once they have one. Run as
// Ref starts, after the notebook is on screen.
export async function attachWaiting() {
  if (!D() || !D().inSuite() || !window.DFConnect.connectOn('moodboards')) return;
  const boards = (await db.listBoards()).filter((b) => b.client && (b.client.waiting || (b.client.from && b.client.waiting === undefined)));
  if (!boards.length) return;
  const records = await D().peopleAll();
  const on = await peopleOn(records);
  const links = await D().linksWhere({ fromApp: 'ref', toApp: 'the-eye', type: 'moodboard' });
  for (const b of boards) {
    const id = clientId(b.client, records, D().findPerson);
    if (!id || !waits(b, { linked: links.some((l) => l.fromId === b.id), shot: shotSince(eyeShoots().shoots, on, id, b.createdAt) })) continue;
    const shoot = shootFor(id, on);
    if (!shoot || (await notHereYet(b)).length) continue; // its photos are still coming: next time
    await attachTo(b, shoot);
    await markWaiting(b.id, false);
  }
}
