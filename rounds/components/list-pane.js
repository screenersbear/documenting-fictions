// The list a person's page was opened from, kept in view beside it on a wide
// window (Starky, 18 Dec; DESIGN.md 9.11). Rounds is still on the person's
// page (#/person/<id>, as on a phone): this draws the section you came from
// (Today, People or Promises, by that section's own screen:
// pages/sections.js) into the pane at the left, and says which one on the
// page (<html data-beside="today">) for styles/desktop-beside.css. Today
// shows its cards one under the other there (pages/today-stacked.js). A
// narrow window has no pane: the phone's screen, with its Back. Opened
// straight at a person (a link, the sample walk), the list is People, where
// Back goes.
import { drawSection } from '../pages/sections.js';
import { markSection } from './navbar.js';
import { sheetIsOpen } from './sheet.js';
import { onChange } from '../data/db.js';

const KEYS = ['today', 'people', 'promises'];
const root = document.documentElement;
const pane = document.getElementById('listPane');
// The styles say when the window is wide enough (--beside: 1 in their media query).
const isWide = () => getComputedStyle(root).getPropertyValue('--beside').trim() === '1';

let from = 1;      // the section last on screen
let shown = -1;    // the section drawn in the pane (-1: none)
let person = '';   // whose page is open ('' for none)
let redrawPage = null;

// A section is on screen: the one a person's page will open beside.
export function sawSection(i) {
  from = i;
}

// The open person's card, tile or rows, in whichever list it is.
function mark() {
  const href = `#/person/${encodeURIComponent(person)}`;
  pane.querySelectorAll('[data-person], .person-card').forEach((el) => {
    el.classList.toggle('is-open', !!person && (el.dataset.person === person || el.getAttribute('href') === href));
  });
}

async function draw(again) {
  const top = again ? pane.querySelector('.scroll')?.scrollTop || 0 : 0;
  await drawSection(from, pane, { stacked: true, again });
  shown = from;
  const screen = pane.querySelector('.screen');
  if (screen) screen.classList.add('still');
  const scroll = pane.querySelector('.scroll');
  if (scroll && top) scroll.scrollTop = top;
}

// A person's page is going on screen: the list is drawn beside it, at the
// same time. page: draws the person's page again (after a change made in the list).
export async function keepList(id, page) {
  person = id;
  redrawPage = page;
  if (!isWide()) { hide(); return; }
  await draw(shown === from); // again each time: what sync or Options changed shows here too
  if (person !== id) return; // moved on while it drew
  pane.hidden = false;
  root.dataset.beside = KEYS[from];
  mark();
  pane.querySelector('.is-open')?.scrollIntoView({ block: 'nearest' });
}

// The rail's mark, with a person open: the list beside them, or People (as on a phone) with none.
export function markList() {
  if (person) markSection(pane.hidden ? 1 : from);
}

function hide() {
  pane.hidden = true;
  pane.replaceChildren();
  shown = -1;
  delete root.dataset.beside;
}

// Any other screen: no pane.
export function dropList() {
  person = '';
  redrawPage = null;
  hide();
}

// Wide to narrow and back: the pane goes and comes, the page stays.
window.addEventListener('resize', () => {
  if (person && isWide() === pane.hidden) keepList(person, redrawPage).then(markList);
});

// A change on either side shows on the other, once no sheet is open.
let waiting = 0;
onChange(() => {
  if (!person || pane.hidden) return;
  clearTimeout(waiting);
  waiting = setTimeout(async function both() {
    if (!person || pane.hidden) return;
    if (sheetIsOpen()) { waiting = setTimeout(both, 300); return; }
    await draw(true);
    mark();
    if (redrawPage) await redrawPage();
  }, 300);
});

// With the list beside the page, the rail goes straight to a section (no
// slide), and Escape shuts the page: the list alone.
document.getElementById('navbar').addEventListener('click', (e) => {
  const sec = e.target.closest('.sec');
  if (!sec || pane.hidden) return;
  e.preventDefault();
  e.stopPropagation();
  location.hash = sec.getAttribute('href');
}, true);
// (Heard first, so a sheet that's open takes its own Escape and the page stays.)
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || pane.hidden || sheetIsOpen() || document.querySelector('.pl-sheet')) return;
  e.preventDefault();
  location.hash = `#/${KEYS[from]}`;
}, true);
