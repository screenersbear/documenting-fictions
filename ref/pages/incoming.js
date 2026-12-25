// INCOMING (Starky, 7 Dec): the boards the other notebooks ask Ref to make
// come in here, so Mood boards holds only the boards themselves. A yes from
// Rounds is a slip at the top (pages/client-slip.js: START THE BOARD or NOT
// NOW); below them, SET ASIDE lists the ones tucked away, each with START
// THE BOARD, until their board is started (then it's on Mood boards). A shoot
// that fell through (Starky, 24 Dec: data/shoot-off.js) waits under POSTPONED
// with BACK ON, or under CANCELED at the foot, folded shut, with BRING BACK.
// Nothing in: the section's mark, big, with one line under it (DESIGN.md 7).
import { incomingOf } from '../data/incoming.js';
import { clientSlip } from '../data/client-board.js';
import { offAsks, offLine } from '../data/shoot-off.js';
import { canceledOpen, toggleCanceled } from '../data/folds.js';
import { clientSlipsHtml, wireClientSlips, startClientBoard, askCallOff, putBackOn } from './client-slip.js';
import { ICONS } from '../components/icons.js';
import { defaultShape } from './options.js';
import { bandHtml } from '../components/band.js';
import { watchTopEdge } from '../components/top-edge.js';
import { esc } from '../components/util.js';
import { MARKS } from '../components/marks.js';

const D = () => window.DFData;
let urls = [];

const EMPTY = `<div class="in-empty">${MARKS.incoming.replace('<svg', '<svg class="in-empty-mark"')}<p>Nothing in yet. When another notebook asks for a board, like a yes in Rounds, it lands here.</p></div>`;

const FOLD_CHEV = '<svg class="fold-chev" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 5 16 12 9 19"/></svg>';

// One row for an ask off the top: who, their handle and when, its button and
// (more) a ... menu to postpone or cancel the shoot. A shoot called off says
// that first, and only who it was with.
const askRow = (link, { attr, label, more }) => {
  const w = clientSlip(link);
  const off = offLine(link);
  const title = off ? link.name || 'Someone' : w.title;
  const bits = [off, w.handle, w.idea, off ? '' : w.when].filter(Boolean).map(esc).join(' · ');
  return `
    <div class="in-ask" data-ask="${esc(link.id)}">
      <span class="in-ask-words"><span class="in-ask-name">${esc(title)}</span>${bits ? `<span class="in-ask-meta">${bits}</span>` : ''}</span>
      <button type="button" class="in-ask-start" ${attr}="${esc(link.id)}">${label}</button>
      ${more ? `<button type="button" class="icon-btn in-ask-more" data-ask-more="${esc(link.id)}" aria-label="Postpone or cancel the shoot with ${esc(link.name || 'them')}">${ICONS.more}</button>` : ''}
    </div>`;
};

export async function incomingScreen(view) {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  const ready = !!(D() && D().linksWhere);
  const links = ready ? await D().linksWhere({ toApp: 'ref' }) : [];
  const { tucked } = incomingOf(links);
  const { postponed, canceled } = offAsks(links);
  const slips = await clientSlipsHtml(urls).catch(() => '');
  view.innerHTML = `
    <div class="screen has-band">
      <div class="scroll">
        ${bandHtml({ title: 'Incoming', place: 'Ref' })}
        ${slips}
        ${tucked.length ? `<div class="list-head"><h2>Set aside <span>${tucked.length}</span></h2></div>
        <div class="list-rule"></div>
        <div class="in-asks">${tucked.map((l) => askRow(l, { attr: 'data-ask-start', label: 'Start the board', more: true })).join('')}</div>` : ''}
        ${postponed.length ? `<div class="list-head"><h2>Postponed <span>${postponed.length}</span></h2></div>
        <div class="list-rule"></div>
        <div class="in-asks">${postponed.map((l) => askRow(l, { attr: 'data-ask-on', label: 'Back on', more: true })).join('')}</div>` : ''}
        ${canceled.length ? `<div class="list-head"><h2><button type="button" class="fold-head" data-canceled aria-expanded="${canceledOpen()}">Canceled <span>${canceled.length}</span>${FOLD_CHEV}</button></h2></div>
        <div class="list-rule"></div>
        <div class="fold-body${canceledOpen() ? '' : ' is-folded'}" data-canceled-body><div class="in-asks">${canceled.map((l) => askRow(l, { attr: 'data-ask-on', label: 'Bring back' })).join('')}</div></div>` : ''}
        ${!slips && !tucked.length && !postponed.length && !canceled.length ? EMPTY : ''}
      </div>
    </div>`;
  watchTopEdge(view);
  const again = () => { if ((location.hash || '') === '#/incoming') incomingScreen(view); };
  wireClientSlips(view, again, defaultShape());
  view.querySelectorAll('[data-ask-start]').forEach((b) => b.addEventListener('click', () => {
    startClientBoard(b.dataset.askStart, defaultShape()).catch(console.error);
  }));
  view.querySelectorAll('[data-ask-on]').forEach((b) => b.addEventListener('click', () => { putBackOn(b.dataset.askOn).then(again).catch(console.error); }));
  view.querySelectorAll('[data-ask-more]').forEach((b) => b.addEventListener('click', () => {
    askCallOff(b.dataset.askMore).then((done) => { if (done) again(); }).catch(console.error);
  }));
  view.querySelector('[data-canceled]')?.addEventListener('click', (e) => {
    const open = toggleCanceled();
    e.currentTarget.setAttribute('aria-expanded', String(open));
    view.querySelector('[data-canceled-body]').classList.toggle('is-folded', !open);
  });
}
