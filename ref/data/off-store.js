// Keeps a board's shoot as postponed, canceled or on again (data/shoot-off.js
// has the rules), and tells Rounds when a yes there is taken back or given
// back. One place, so every way a board comes back on tells it: BACK ON and
// BRING BACK (pages/board-off.js) and being sent to a shoot (data/sendshoot.js).
import * as db from './db.js';
import { offOf, boardOff, boardOn, roundsIdOf, askFor } from './shoot-off.js';
import { clientId } from './next-time.js';

const D = () => window.DFData;

// Rounds hears of a canceled shoot, or one that's on again, the next time it opens.
export async function tellRounds(link, off) {
  const ask = askFor(link, off);
  if (ask) await D().askRounds('ref', ask).catch(console.error);
}

// The yes a board came from, as its link. Links stay on the device that made
// them, so on another one it's found by who the board is for.
async function yesOf(board) {
  const c = board.client;
  if (!c || !c.from) return null;
  const link = await D().getLink(c.from);
  if (link) return link;
  const records = await D().peopleAll();
  const id = clientId(c, records, D().findPerson);
  return { fromApp: 'rounds', fromId: roundsIdOf(records.find((r) => r.id === id)) };
}

// Saves how the board's shoot stands ('' for on) and tells Rounds. Gives the
// board as saved, or null when it's gone.
export async function keepOff(id, off) {
  const board = await db.getBoard(id);
  if (!board) return null;
  if (!off && !offOf(board)) return board;
  const now = off ? boardOff(board, off, D().nowIso()) : boardOn(board);
  await db.keepBoard(now);
  const yes = await yesOf(board);
  if (yes) await tellRounds({ ...yes, off: offOf(board) }, off);
  return now;
}
