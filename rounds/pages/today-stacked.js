// Today's cards one under the other, each with its own DONE, LATER and
// WRITE TO (Starky, 18 Dec; DESIGN.md 9.11): how Today shows on a wide
// window while it's kept in view beside a person's page
// (components/list-pane.js), where the phone flips through them one at a
// time. The same card, buttons and words (pages/today-card.js); a tap on a
// card, DONE or WRITE TO opens the one sheet, LATER moves it to tomorrow,
// exactly as on the card in front on a phone (pages/today.js).
import { cardHtml, writeLabel } from './today-card.js';
import { cardAway } from './card-swipe.js';
import { writeTo } from './move-done.js';
import { laterMove } from '../data/moves.js';
import { laterLine, tell } from '../data/brain-lines.js';
import { esc } from '../components/util.js';

// A big monitor shows every card, side by side, with no person open too
// (--all-cards: 1 in styles/desktop-big.css).
export const allCardsShow = () => getComputedStyle(document.documentElement).getPropertyValue('--all-cards').trim() === '1';

// left: the people still waiting today, in order.
export const stackedHtml = (left, today) => `<div class="stack-col">${left.map((p) => `
  <div class="stack-item" data-person="${esc(p.id)}">${cardHtml(p, today)}
    <div class="today-btns">
      <button type="button" class="btn secondary" data-later>Later</button>
      <button type="button" class="btn primary" data-write><span>${esc(writeLabel(p))}</span></button>
    </div>
  </div>`).join('')}</div>`;

export function wireStacked(view, left, redraw) {
  view.querySelectorAll('.stack-item').forEach((item, i) => {
    const p = left[i];
    // Their due move done on the sheet: the card goes off to the side.
    const open = () => writeTo(p, redraw, { gone: (d) => (d.line.extra ? null : cardAway(item, 1, 0)) });
    item.querySelector('.card-top').addEventListener('click', open);
    item.querySelector('.card.top').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    item.querySelector('[data-write]').addEventListener('click', open);
    item.querySelector('[data-later]').addEventListener('click', async () => {
      await Promise.all([laterMove(p), cardAway(item, 0)]);
      tell(laterLine(p.next?.kind));
      await redraw();
    });
  });
}
