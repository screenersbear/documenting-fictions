// Where I want to be (Starky, 18 Dec): one to three directions for your
// photography, in your own words, each on its own card. They show at the top
// of the shelf's pencil sheet too. Kept as you type (shared/data/where.js).
import { shortBandHtml } from '../components/band.js';
import { watchTopEdge } from '../components/top-edge.js';
import { esc, debounce } from '../components/util.js';

const HINTS = ['More portraits that feel like film stills', 'Work with actors', 'Get a series into a magazine'];

export function whereScreen(view) {
  const W = window.DFWhere;
  const kept = W ? W.readWhere(localStorage) : [];
  view.innerHTML = `
    <div class="screen has-band">
      <div class="scroll where-page">
        ${shortBandHtml({ name: 'Where I want to be', back: '#/ideas', backLabel: 'Ideas' })}
        <p class="note where-lead">One to three directions for your photography, in your own words. They sit at the top of the pencil on the shelf, so you see them each time you jot something down.</p>
        <div class="where-cards">${HINTS.map((hint, n) => `
          <label class="where-card"><span class="idea-label">${['First', 'Second', 'Third'][n]}</span>
            <textarea class="where-words" rows="2" maxlength="${W ? W.LONG : 120}" placeholder="${esc(hint)}" data-where="${n}">${esc(kept[n] || '')}</textarea></label>`).join('')}
        </div>
      </div>
    </div>`;
  watchTopEdge(view);
  const boxes = [...view.querySelectorAll('[data-where]')];
  const keep = () => { if (W) W.setWhere(localStorage, boxes.map((b) => b.value)); };
  const soon = debounce(keep, 500);
  boxes.forEach((b) => { b.addEventListener('input', soon); b.addEventListener('blur', keep); });
}
