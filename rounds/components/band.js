// The band on top of Today, People and Promises (DESIGN.md 9.1), in the
// colours of Rounds' cover (styles/band-colors.css): the title, its two ring
// buttons (the list, what's pending everywhere: shared/components/pending-sheet.js,
// 29 Nov; and Options), Rounds' mark (an arc with three stops, as on the cover:
// on teal an ink arc with mango and white stops, cut by the band's foot), and the label line: where you are,
// a hairline, today's date. And the short band on a person's page (9.3).
import { esc } from './util.js';
import { MENU, BACK, MORE } from './icons.js';

const ring = (label, attr, svg) => `<button type="button" class="ring-btn" ${attr} aria-label="${label}"><span>${svg}</span></button>`;
const MARK = '<svg class="band-mark" viewBox="0 0 80 40" aria-hidden="true"><path d="M8 40 A32 32 0 0 1 72 40" fill="none" stroke-width="6" style="stroke:var(--partner)"/><circle cx="12.3" cy="24" r="7" style="fill:var(--stop)"/><circle cx="40" cy="8" r="5.5" fill="#FFFFFF"/><circle cx="67.7" cy="24" r="4" style="fill:var(--stop)"/></svg>';

// SAT 14 NOV (the capitals are the band's).
export const bandDate = (d = new Date()) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');

// title: the band's big word; place: the label line's.
export function bandHtml({ title, place }) {
  return `
    <header class="band">
      <h1 class="band-title">${esc(title)}</h1>
      <div class="band-btns">${window.DFList ? window.DFList.buttonHtml() : ''}${ring('Options', 'data-app-menu', MENU)}</div>
      ${MARK}
      <p class="band-line"><b>${esc(place)}</b><span class="band-rule"></span><span class="band-date">${bandDate()}</span></p>
    </header>`;
}

// The short band: back (a link), the place on the hairline, the ... menu
// (none without more: an empty ring keeps the place centred).
export function shortBandHtml({ place, back, more }) {
  return `
    <header class="band band-short">
      <a class="ring-btn" href="${back}" aria-label="Back"><span>${BACK}</span></a>
      <p class="band-line"><b>${esc(place)}</b><span class="band-rule"></span></p>
      ${more ? ring(more, 'data-band-more', MORE) : '<span class="ring-btn ring-none" aria-hidden="true"></span>'}
    </header>`;
}
