// Postpone or cancel from a mood board (Starky, 25 Dec), for a board on no
// shoot in The Eye yet; once it's on one, The Eye says how the shoot stands.
// It's kept on the board (off, offAt: data/shoot-off.js), so it syncs with
// it. A shoot asked for from it that The Eye hasn't made yet is called back.
// Canceling one that came from a yes in Rounds takes the yes back there.
import * as db from '../data/db.js';
import { offOf, boardOff, boardOn, roundsIdOf } from '../data/shoot-off.js';
import { clientId } from '../data/next-time.js';
import { attachWaiting } from '../data/board-for.js';
import { offSheet } from '../components/off-sheet.js';
import { toast } from '../components/toast.js';
import { tellRounds } from './client-slip.js';

const D = () => window.DFData;
const shootLinks = (id) => D().linksWhere({ fromApp: 'ref', fromId: id, toApp: 'the-eye', type: 'moodboard' });

// Whether the board can be postponed or canceled here: on no shoot, and not canceled already.
export async function canCallOff(board) {
  if (!D() || !D().inSuite() || offOf(board) === 'canceled') return false;
  return !(await shootLinks(board.id)).some((l) => l.toId);
}

// The yes it came from, as its link. Links stay on the device that made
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

// Saves how the board's shoot stands ('' for on again) and tells Rounds. Gives the board as saved.
async function keep(id, off) {
  const board = await db.getBoard(id);
  if (!board) return null;
  const now = off ? boardOff(board, off, D().nowIso()) : boardOn(board);
  await db.keepBoard(now);
  const yes = await yesOf(board);
  if (yes) await tellRounds({ ...yes, off: offOf(board) }, off);
  return now;
}

// POSTPONE OR CANCEL: which, then it's kept. The board as saved, or null when nothing was picked.
export async function askBoardOff(board) {
  const c = board.client || {};
  const pick = await offSheet({
    title: c.name ? `The shoot with ${c.name}` : `The shoot for ${board.name}`,
    now: offOf(board),
    postponed: 'The board waits here until it\'s back on.',
    canceled: `The board stays here, marked, and you can bring it back.${c.from ? ' Rounds stops planning for it.' : ''}`,
  });
  if (!pick) return null;
  const asked = (await shootLinks(board.id)).filter((l) => l.pending && l.makeShoot);
  if (asked.length) await D().dropLinks(asked.map((l) => l.id));
  const now = await keep(board.id, pick);
  toast(pick === 'canceled' ? 'Shoot canceled' : 'Shoot postponed');
  return now;
}

// The shoot's back on: the board as it was, and onto their shoot if they have one coming.
export async function putBoardBackOn(id) {
  await keep(id, '');
  await attachWaiting().catch(console.error);
}
