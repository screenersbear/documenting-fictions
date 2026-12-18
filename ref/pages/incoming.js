// INCOMING (Starky, 7 Dec): the boards the other notebooks ask Ref to make
// come in here, so Mood boards holds only the boards themselves. A yes from
// Rounds is a slip at the top (pages/client-slip.js: START THE BOARD or NOT
// NOW); below them, SET ASIDE lists the ones tucked away, each with START
// THE BOARD, until their board is started (then it's on Mood boards).
// Nothing in: the section's mark, big, with one line under it (DESIGN.md 7).
import { incomingOf } from '../data/incoming.js';
import { clientSlip } from '../data/client-board.js';
import { clientSlipsHtml, wireClientSlips, startClientBoard } from './client-slip.js';
import { defaultShape } from './options.js';
import { bandHtml } from '../components/band.js';
import { watchTopEdge } from '../components/top-edge.js';
import { esc } from '../components/util.js';
import { MARKS } from '../components/marks.js';

const D = () => window.DFData;
let urls = [];

const EMPTY = `<div class="in-empty">${MARKS.incoming.replace('<svg', '<svg class="in-empty-mark"')}<p>Nothing in yet. When another notebook asks for a board, like a yes in Rounds, it lands here.</p></div>`;

// One row for a tucked-away ask: who, their handle and when, and START THE BOARD.
const tuckedRow = (link) => {
  const w = clientSlip(link);
  const bits = [w.handle, w.idea, w.when].filter(Boolean).map(esc).join(' · ');
  return `
    <div class="in-ask" data-ask="${esc(link.id)}">
      <span class="in-ask-words"><span class="in-ask-name">${esc(w.title)}</span>${bits ? `<span class="in-ask-meta">${bits}</span>` : ''}</span>
      <button type="button" class="in-ask-start" data-ask-start="${esc(link.id)}">Start the board</button>
    </div>`;
};

export async function incomingScreen(view) {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  const ready = !!(D() && D().linksWhere);
  const { tucked } = incomingOf(ready ? await D().linksWhere({ toApp: 'ref' }) : []);
  const slips = await clientSlipsHtml(urls).catch(() => '');
  view.innerHTML = `
    <div class="screen has-band">
      <div class="scroll">
        ${bandHtml({ title: 'Incoming', place: 'Ref' })}
        ${slips}
        ${tucked.length ? `<div class="list-head"><h2>Set aside <span>${tucked.length}</span></h2></div>
        <div class="list-rule"></div>
        <div class="in-asks">${tucked.map(tuckedRow).join('')}</div>` : ''}
        ${!slips && !tucked.length ? EMPTY : ''}
      </div>
    </div>`;
  watchTopEdge(view);
  wireClientSlips(view, () => incomingScreen(view), defaultShape());
  view.querySelectorAll('[data-ask-start]').forEach((b) => b.addEventListener('click', () => {
    startClientBoard(b.dataset.askStart, defaultShape()).catch(console.error);
  }));
}
