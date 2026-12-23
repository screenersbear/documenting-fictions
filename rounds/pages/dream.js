// THE DREAM LIST (Starky, 18 Dec), from People: the people and brands you
// dream of making something with, each with why and, if you like, an idea
// for them (data/dream.js). No moves, dates or follow ups here. In Ref,
// an idea can be tagged with them, and a mood board can bring them in as
// talent. + ADD puts someone on it; a tap on an entry changes it.
import { shortBandHtml } from '../components/band.js';
import { esc } from '../components/util.js';
import { CHEV, PLUS } from '../components/icons.js';
import { DREAM_KINDS } from '../data/dream.js';
import { getDream } from '../data/dream-store.js';
import { openDreamSheet } from './dream-sheet.js';

const rowHtml = (e) => `<button type="button" class="msg-row dream-row" data-entry="${esc(e.id)}">
  <span class="msg-words"><span class="msg-kind">${esc(e.name)} <span class="dream-kind">${esc(DREAM_KINDS[e.kind])}</span></span>
  <span class="msg-text">${esc(e.why || 'Why them? Tap to add a line.')}</span>${e.idea ? `<span class="msg-text dream-idea">Idea: ${esc(e.idea)}</span>` : ''}</span>${CHEV}</button>`;

// add: true opens the sheet for someone new straight away (the shelf's pencil).
export async function dreamScreen(view, { add = false } = {}) {
  const list = await getDream();
  view.innerHTML = `<div class="screen"><div class="scroll">
    ${shortBandHtml({ place: 'Dream list', back: '#/people' })}
    <p class="note">The people and brands you'd love to make something with. In Ref, tag an idea with them or bring them into a mood board.</p>
    <button type="button" class="person-act person-act-add dream-add" data-add>${PLUS}Add someone</button>
    ${list.length ? `<div class="msg-list dream-list">${list.map(rowHtml).join('')}</div>` : '<p class="note dream-empty">Nobody yet. Who would you shoot if you could shoot anyone?</p>'}
  </div></div>`;
  const redraw = () => dreamScreen(view).then(() => view.querySelector('.screen')?.classList.add('still'));
  view.querySelector('[data-add]').addEventListener('click', () => openDreamSheet(redraw));
  view.querySelector('.scroll').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-entry]');
    if (!b) return;
    const entry = list.find((x) => x.id === b.dataset.entry);
    if (entry) openDreamSheet(redraw, { entry });
  });
  if (add) openDreamSheet(redraw);
}
