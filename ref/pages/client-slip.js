// A yes from Rounds in Incoming (round 2, connect/06; Mood boards until 7 Dec): one slip at the
// top, FROM ROUNDS, "Shooting with Dana Ortiz", their photo, handle, the
// idea you reached out with and the day they agreed, then START THE BOARD (a board named for them: data/client-board.js)
// or NOT NOW, which tucks it away: the offer stays in Options, under
// Boards, until the board's started. POSTPONE OR CANCEL under them is for a
// shoot that fell through (Starky, 24 Dec: data/shoot-off.js). Rounds' OPEN (?client=<link id>)
// starts it too, or opens it once it's there.
import * as db from '../data/db.js';
import { clientSlip, clientBoard, offersOf } from '../data/client-board.js';
import { offOf, calledOff, backOn, askFor } from '../data/shoot-off.js';
import { choiceSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { esc } from '../components/util.js';
import { withNewFonts } from '../data/board-fonts.js';
import { attachWaiting } from '../data/board-for.js';

const D = () => window.DFData;
const C = () => window.DFConnect;
const ready = () => !!(D() && C() && D().linksWhere);

// The yeses whose board isn't started and whose shoot is still on (offers), newest first.
export async function clientOffers() {
  if (!ready()) return [];
  return offersOf(await D().linksWhere({ toApp: 'ref', type: 'new-client' })).filter((l) => !offOf(l)).reverse();
}

// Their photo, as Rounds passed it on ('' for none), as an address kept in urls.
async function photoUrl(link, urls) {
  const pics = await D().linkPictures(link.id).catch(() => null);
  const url = pics && pics.cover ? D().pictureUrl(pics.cover) : '';
  if (url) urls.push(url);
  return url;
}

// Every slip waiting here, as markup (photo addresses go in urls).
export async function clientSlipsHtml(urls) {
  if (!ready()) return '';
  const waiting = (await C().slipsFor('ref')).filter((l) => l.type === 'new-client' && !l.toId);
  const out = [];
  for (const link of waiting) {
    const w = clientSlip(link);
    const url = await photoUrl(link, urls);
    out.push(C().slipHtml({
      link,
      title: w.title,
      line: w.line,
      body: `<div class="ref-slip-who"><span class="ref-slip-photo" aria-hidden="true">${url ? `<img src="${url}" alt="" />` : ''}</span>
        <span class="ref-slip-words">${w.handle ? `<span class="ref-slip-handle">${esc(w.handle)}</span>` : ''}${w.idea ? `<span class="ref-slip-when">${esc(w.idea)}</span>` : ''}${w.when ? `<span class="ref-slip-when">${esc(w.when)}</span>` : ''}</span></div>`,
      main: 'Start the board',
    }));
  }
  return out.join('');
}

// The board for a yes: made once (the link keeps its id), then opened.
// shape: the default page size (Options).
export async function startClientBoard(linkId, shape) {
  const link = await D().getLink(linkId);
  if (!link) return null;
  const had = link.toId ? await db.getBoard(link.toId) : null;
  const board = had || (await db.saveBoard(withNewFonts(clientBoard(link, shape))));
  if (!had || !link.openedAt) await D().saveLink({ ...backOn(link), toId: board.id, openedAt: link.openedAt || D().nowIso() });
  if (!had) await tellRounds(link, '');
  location.hash = `#/board/${encodeURIComponent(board.id)}`;
  if (!had) attachWaiting().catch(console.error); // on their shoot now, if one's planned
  return board;
}

// Rounds hears of a canceled shoot, or one that's on again, the next time it opens.
async function tellRounds(link, off) {
  const ask = askFor(link, off);
  if (ask) await D().askRounds('ref', ask).catch(console.error);
}

// POSTPONE OR CANCEL: which, then it's kept. True once one was picked.
export async function askCallOff(linkId) {
  const link = await D().getLink(linkId);
  if (!link) return false;
  const name = String(link.name || '').trim() || 'them';
  const now = offOf(link);
  const pick = await choiceSheet({ title: `The shoot with ${name}`, options: [
    ...(now === 'postponed' ? [] : [{ key: 'postponed', label: 'Postponed', detail: 'It waits here in Incoming until it\'s back on.' }]),
    { key: 'canceled', label: 'Canceled', detail: 'Kept at the bottom of Incoming. Rounds stops planning for it.' },
  ] });
  if (!pick) return false;
  await D().saveLink(calledOff(link, pick, D().nowIso()));
  await tellRounds(link, pick);
  toast(pick === 'canceled' ? 'Shoot canceled' : 'Shoot postponed');
  return true;
}

// The shoot's back on: its slip is at the top again.
export async function putBackOn(linkId) {
  const link = await D().getLink(linkId);
  if (!link) return;
  await D().saveLink(backOn(link));
  await tellRounds(link, '');
}

// START THE BOARD, NOT NOW (tucked away; the offer stays in Options), or
// POSTPONE OR CANCEL, which only Ref's slips have, on a line of its own.
export function wireClientSlips(root, redraw, shape) {
  root.querySelectorAll('.df-slip[data-slip]').forEach((slip) => {
    slip.insertAdjacentHTML('beforeend', '<button type="button" class="df-slip-later ref-slip-off" data-slip-off>Postpone or cancel</button>');
    slip.addEventListener('click', (e) => { slipTap(e, slip, redraw, shape).catch(console.error); });
  });
}
async function slipTap(e, slip, redraw, shape) {
  if (e.target.closest('[data-slip-off]')) { if (await askCallOff(slip.dataset.slip)) redraw(); return; }
  const go = e.target.closest('[data-slip-open]');
  if (!go && !e.target.closest('[data-slip-later]')) return;
  if (go) { await startClientBoard(slip.dataset.slip, shape); return; }
  const link = await D().getLink(slip.dataset.slip);
  if (link) await C().tuckSlip(link);
  slip.remove();
  redraw();
}
