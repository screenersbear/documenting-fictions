// Start a shoot for them, on Mood boards (Starky, 18 Dec): which boards
// can (for someone with no shoot coming, inside Documenting Fictions with
// Mood boards switched on), and the asking: the board drawn as Send to shoot
// draws it, then a link that has The Eye make the shoot the next time it
// opens. Ref stays where it is. The rules are in data/start-shoot.js.
import { drawBoard, boardKey, goAheadWith } from '../data/sendshoot.js';
import { boardClient } from '../data/client-board.js';
import { peopleOn, shootFor } from '../data/board-for.js';
import { clientId } from '../data/next-time.js';
import { canStartShoot, shootWaitingFor, startShootLink, startedWords } from '../data/start-shoot.js';
import { toast, hideToast } from '../components/toast.js';

const D = () => window.DFData;
const on = () => !!(D() && D().inSuite() && (!window.DFConnect || window.DFConnect.connectOn('moodboards')));

// { can, waiting }: the ids of the boards that can start a shoot, and of
// those with one already asked for. onShoots: { boardId: [shoot names] }.
export async function startShootBoards(boards, onShoots) {
  const can = new Set();
  const waiting = new Set();
  if (!on()) return { can, waiting };
  const links = await D().linksWhere({ fromApp: 'ref', toApp: 'the-eye', type: 'moodboard' });
  let people = null;
  let records = null;
  for (const b of boards) {
    if (shootWaitingFor(links, b.id)) { waiting.add(b.id); continue; }
    const c = b.client || {};
    let coming = false;
    if (c.name) {
      records = records || await D().peopleAll();
      people = people || await peopleOn(records);
      const id = clientId(c, records, D().findPerson);
      coming = !!id && !!shootFor(id, people);
    }
    if (canStartShoot(b, { onShoots: onShoots[b.id], coming })) can.add(b.id);
  }
  return { can, waiting };
}

// Draws the board and leaves the link. True once it's asked.
export async function startShootFor(board) {
  if (!(await goAheadWith(board))) return false;
  let drawn;
  try {
    drawn = await drawBoard(board, (i) => toast(`Getting page ${i + 1} of ${board.pages.length} ready`, { ms: 60000 }));
  } catch (e) {
    console.error(e);
    toast("The shoot couldn't be started");
    return false;
  }
  hideToast();
  await D().saveLink(startShootLink(board, drawn.about, boardKey(board), boardClient(board), D().nowIso()), drawn.pictures);
  toast(startedWords(board));
  return true;
}
