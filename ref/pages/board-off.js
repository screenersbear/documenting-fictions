// Postpone or cancel from a mood board (Starky, 25 Dec), for a board on no
// shoot in The Eye yet; once it's on one, The Eye says how the shoot stands.
// It's kept on the board (off, offAt: data/shoot-off.js), so it syncs with
// it. A shoot asked for from it that The Eye hasn't made yet is called back.
// Canceling one that came from a yes in Rounds takes the yes back there.
import * as db from '../data/db.js';
import { offOf, boardOffFlag, shootFlag } from '../data/shoot-off.js';
import { keepOff } from '../data/off-store.js';
import { boardShoots } from '../data/sendshoot.js';
import { attachWaiting } from '../data/board-for.js';
import { offSheet } from '../components/off-sheet.js';
import { toast } from '../components/toast.js';
import { esc } from '../components/util.js';

const D = () => window.DFData;
const shootLinks = (id) => D().linksWhere({ fromApp: 'ref', fromId: id, toApp: 'the-eye', type: 'moodboard' });

// Whether it's on no shoot in The Eye, and whether it can be postponed or canceled here (not canceled already).
export async function onNoShoot(board) {
  return !!D() && D().inSuite() && !(await shootLinks(board.id)).some((l) => l.toId);
}
export const canCallOff = async (board) => offOf(board) !== 'canceled' && onNoShoot(board);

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
  const now = await keepOff(board.id, pick);
  toast(pick === 'canceled' ? 'Shoot canceled' : 'Shoot postponed');
  return now;
}

// The shoot's back on: the board as it was, and onto their shoot if they have
// one coming. Gives the board as it is now.
export async function putBoardBackOn(id) {
  await keepOff(id, '');
  await attachWaiting().catch(console.error);
  return db.getBoard(id);
}

// The button's words for a board whose shoot is off.
export const backOnWords = (board) => (offOf(board) === 'canceled' ? 'Bring back' : 'Back on');

// The open board says it too, under its name: its own shoot, or the ones in
// The Eye that are postponed or canceled there.
export async function showBoardOff(box, board) {
  const shoots = (await boardShoots().catch(() => ({})))[board.id] || [];
  const flags = shoots.length ? shoots.filter((s) => s.off).map(shootFlag) : [boardOffFlag(board)].filter(Boolean);
  box.innerHTML = flags.map((f) => `<span class="flag flag-off">${esc(f)}</span>`).join('');
  box.hidden = !flags.length;
}
