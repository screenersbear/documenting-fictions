// Mood boards: every mood board on one page that scrolls, each a big cover
// (its first photo) with its name, pages, date and the shoots it's on (or,
// for their board not sent yet, their handle). Only the boards: what
// the other notebooks ask for (a yes from Rounds) comes in to Incoming
// (pages/incoming.js, Starky 7 Dec). Send to shoot is left out
// while Mood boards is switched off (the shelf's HOW THEY CONNECT). At the
// top, NEW BOARD and IMPORT (a PDF or photos: pages/import.js), round 3,
// ref/08-new-and-import; a board from a PDF says so after its name until
// it's renamed. A board for someone with no shoot coming has Start a shoot
// for them (pages/start-shoot.js, Starky 18 Dec): The Eye makes the shoot,
// and Ref stays here. Boards whose shoots have all been captured wait at the
// bottom under Past shoots, folded shut (Starky, 23 Dec: data/past-boards.js);
// they open as any board does, and Use it again starts a new one from them
// (components/reuse-sheet.js says what it does, then asks its name and shoot).
// A shoot postponed or canceled in The Eye says so on the board's flag
// (Starky, 24 Dec: data/shoot-off.js); a board on no shoot yet is postponed or
// canceled from its ... menu, and gets a button to bring it back (board-off.js).
import * as db from '../data/db.js';
import { lib, thumbUrl, photoById } from '../data/library.js';
import { remember, undoLast } from '../components/undo.js';
import { sendToShoot, sendTo, shootRows, boardShoots, pastBoards, keepUp } from '../data/sendshoot.js';
import { askReuse } from '../components/reuse-sheet.js';
import { choiceSheet, confirmSheet, promptSheet } from '../components/dialogs.js';
import { toast } from '../components/toast.js';
import { ICONS } from '../components/icons.js';
import { esc, shortDate } from '../components/util.js';
import { bandHtml } from '../components/band.js';
import { watchTopEdge } from '../components/top-edge.js';
import { importBoard } from './import.js';
import { listName } from '../data/import-board.js';
import { pastOpen, togglePast } from '../data/folds.js';
import { offOf, boardOffFlag, shootFlag } from '../data/shoot-off.js';
import { boardCopy, copyName } from '../data/past-boards.js';
import { canCallOff, askBoardOff, putBoardBackOn } from './board-off.js';
import { startShootBoards, startShootFor } from './start-shoot.js';

const FOLD_CHEV = '<svg class="fold-chev" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 5 16 12 9 19"/></svg>';
const sending = () => !window.DFConnect || window.DFConnect.connectOn('moodboards');

export async function boardsScreen(view) {
  const boards = await db.listBoards();
  const onShoots = await boardShoots().catch(() => ({})); // inside Documenting Fictions: the shoots each board was sent to
  const pastIds = await pastBoards().catch(() => new Set());
  const now = boards.filter((b) => !pastIds.has(b.id));
  const past = boards.filter((b) => pastIds.has(b.id));
  const starts = await startShootBoards(boards, onShoots).catch(() => ({ can: new Set(), waiting: new Set() }));
  const firstPhoto = (b) => b.pages.flatMap((p) => p.images).map((im) => im && photoById(im.id)).find(Boolean);
  const card = (b) => {
    const p = firstPhoto(b);
    const href = `#/board/${esc(b.id)}`;
    const shoots = (onShoots[b.id] || []).map((s) => `<span class="flag${s.off ? ' flag-off' : ''}">${esc(shootFlag(s))}</span>`).join('');
    const c = b.client || {};
    const who = c.handle ? `<span class="flag flag-handle">@${esc(c.handle)}</span>` : c.personId && c.name ? `<span class="flag">For ${esc(c.name)}</span>` : ''; // for someone, on no shoot yet
    const off = shoots ? '' : offOf(b); // on a shoot, The Eye says how it stands
    const flags = off ? `<span class="flag flag-off">${boardOffFlag(b)}</span>${who}` : shoots || (starts.waiting.has(b.id) ? '<span class="flag">Shoot waiting in The Eye</span>' : who);
    return `
      <div class="board-card" data-b>
        <a class="card-cover" href="${href}" aria-label="Open ${esc(b.name)}">${p ? `<img src="${thumbUrl(p)}" alt="" />` : ''}</a>
        <div class="card-info">
          <a class="card-words" href="${href}">
            <span class="card-name">${esc(listName(b))}</span>
            <span class="card-meta">${b.pages.length} ${b.pages.length === 1 ? 'page' : 'pages'} · ${esc(shortDate(b.updatedAt))}</span>
            ${flags ? `<span class="flags">${flags}</span>` : ''}
          </a>
          <button type="button" class="icon-btn card-more" data-more="${esc(b.id)}" aria-label="More for ${esc(b.name)}">${ICONS.more}</button>
        </div>
        ${starts.can.has(b.id) ? `<button type="button" class="board-start-shoot" data-start="${esc(b.id)}">Start a shoot for them</button>` : ''}
        ${off ? `<button type="button" class="board-start-shoot" data-on="${esc(b.id)}">${off === 'canceled' ? 'Bring back' : 'Back on'}</button>` : ''}
        ${pastIds.has(b.id) ? `<button type="button" class="board-start-shoot" data-again="${esc(b.id)}">Use it again</button>` : ''}
      </div>`;
  };
  view.innerHTML = `
    <div class="screen has-band">
      <div class="scroll">
        ${bandHtml({ title: 'Ref', place: 'Mood boards' })}
        <div class="big-btn-row boards-adds">
          <a class="big-btn big-btn-book" href="#/new"><span class="big-btn-plus" aria-hidden="true">${ICONS.plus}</span><span class="big-btn-words"><b>New board</b></span></a>
          <button type="button" class="big-btn big-btn-line" data-import><span class="big-btn-plus" aria-hidden="true">${ICONS.plus}</span><span class="big-btn-words"><b>Import</b><span>a PDF or photos</span></span></button>
        </div>
        <div class="list-head"><h2>Boards <span>${now.length}</span></h2></div>
        <div class="list-rule"></div>
        <div class="board-cards">${now.map(card).join('')}</div>
        ${past.length ? `<div class="list-head past-boards-head"><h2><button type="button" class="fold-head" data-past aria-expanded="${pastOpen()}">Past shoots <span>${past.length}</span>${FOLD_CHEV}</button></h2></div>
        <div class="list-rule"></div>
        <div class="fold-body${pastOpen() ? '' : ' is-folded'}" data-past-body><div class="board-cards">${past.map(card).join('')}</div></div>` : ''}
        ${!lib.photos.length ? '<p class="note">Start in <a href="#/folder/incoming">Incoming</a>: bring in the photos you want to work with, then make a board from them.</p>' : ''}
      </div>
    </div>`;
  watchTopEdge(view);
  view.querySelector('[data-import]').addEventListener('click', () => { importBoard().catch((e) => { console.error(e); toast("Those couldn't be brought in"); }); });
  view.querySelectorAll('[data-start]').forEach((btn) => btn.addEventListener('click', async () => {
    btn.disabled = true;
    const b = boards.find((x) => x.id === btn.dataset.start);
    if (await startShootFor(b).catch(() => false)) { if ((location.hash || '') === '#/boards') boardsScreen(view); } else btn.disabled = false;
  }));
  const again = () => { if ((location.hash || '') === '#/boards') boardsScreen(view); };
  view.querySelectorAll('[data-on]').forEach((btn) => btn.addEventListener('click', () => { putBoardBackOn(btn.dataset.on).then(again).catch(console.error); }));
  view.querySelector('[data-past]')?.addEventListener('click', (e) => {
    const open = togglePast();
    e.currentTarget.setAttribute('aria-expanded', String(open));
    view.querySelector('[data-past-body]').classList.toggle('is-folded', !open);
  });
  view.querySelectorAll('[data-again]').forEach((btn) => btn.addEventListener('click', async () => {
    const b = boards.find((x) => x.id === btn.dataset.again);
    const names = boards.map((x) => x.name);
    const shoots = sending() ? shootRows() : null;
    const ask = await askReuse({ boardName: b.name, name: copyName(b.name, names), shoots });
    if (!ask) return;
    try {
      const copy = await db.saveBoard({ ...boardCopy(b, names), name: ask.name });
      const shoot = ask.shootId && (await sendTo(copy, ask.shootId)) && shoots.find((s) => s.id === ask.shootId);
      location.hash = `#/board/${copy.id}`;
      if (shoot) toast(`On ${shoot.name} in The Eye`);
    } catch (e) { console.error(e); toast("The board couldn't be copied"); }
  }));
  view.querySelectorAll('[data-more]').forEach((btn) => btn.addEventListener('click', async () => {
    const b = boards.find((x) => x.id === btn.dataset.more);
    const key = await choiceSheet({ title: b.name, options: [...(sending() ? [{ key: 'send', label: 'Send to shoot' }] : []), ...((await canCallOff(b)) ? [{ key: 'off', label: 'Postpone or cancel', detail: 'The shoot this board is for' }] : []), { key: 'rename', label: 'Rename' }, { key: 'delete', label: 'Delete', danger: true }] });
    if (key === 'send') {
      await sendToShoot(b);
      if ((location.hash || '') === '#/boards') boardsScreen(view);
    } else if (key === 'off') {
      if (await askBoardOff(b)) again();
    } else if (key === 'rename') {
      const name = await promptSheet({ title: 'Rename board', value: b.name });
      if (name) { await db.saveBoard({ ...b, name, fromPdf: false }); boardsScreen(view); keepUp(b.id); }
    } else if (key === 'delete') {
      if (await confirmSheet({ title: 'Delete this board?', message: `<b>${esc(b.name)}</b> will be gone. Its photos stay in the notebook.`, confirmLabel: 'Delete', danger: true })) {
        await db.deleteBoard(b.id);
        boardsScreen(view);
        const back = async () => { await db.saveBoard(b); };
        remember('deleting a board', back);
        toast('Board deleted', { action: { label: 'Undo', run: () => undoLast().then(() => boardsScreen(view)) } });
      }
    }
  }));
}
