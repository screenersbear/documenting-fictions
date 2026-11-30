// The section bar (DESIGN.md 9.4, as the other notebooks'): each section's
// mark over its name, Today, People, Promises (Messages until 21 Nov: it
// looked like a place to send messages; they're in Options now). Tap one, or swipe along the
// bar, and the notebook slides over to it (a plain slide, the page under the
// finger); inside the suite, swiping right on Today shuts the notebook. A
// swipe on a section's own page does the same as one on the bar.
import { dragFrame, settleFrame, turnTo, isTurning, drawBeside, slideOffset } from './spread.js';

// The marks (styles/section-bar.css colours them): a round inside a ring,
// two people overlapping, a seal with its ribbon.
const MARKS = {
  today: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="mk-ring" cx="12" cy="12" r="10"/><circle class="mk-2" cx="12" cy="12" r="4"/></svg>',
  people: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="mk-1" cx="8.5" cy="12" r="7.5"/><circle class="mk-2" cx="15.5" cy="12" r="7.5" opacity=".85"/></svg>',
  promises: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="mk-2" d="M7.5 13.5L5 23l7-3.2 7 3.2-2.5-9.5z"/><circle class="mk-1" cx="12" cy="9" r="8"/></svg>',
};
export const SECTIONS = [
  { href: '#/today', name: 'Today', key: 'today', icon: MARKS.today },
  { href: '#/people', name: 'People', key: 'people', icon: MARKS.people },
  { href: '#/promises', name: 'Promises', key: 'promises', icon: MARKS.promises },
];

const bar = document.getElementById('navbar');
const frame = document.getElementById('frame');
const suite = !!window.DF_SUITE; // on its own, Rounds has no shelf to shut onto
// In the suite, the way back to the notebooks at its left (shared/components/way-back.js, 29 Nov; app.js's [data-books]).
const way = suite && window.DFWayBack ? window.DFWayBack.html() : '';
bar.classList.toggle('has-way', !!way);
bar.innerHTML = `${way}<div class="sec-row">${SECTIONS.map((s, i) => `<a class="sec sec-${s.key}" href="${s.href}" data-sec="${i}">${s.icon}<span>${s.name}</span></a>`).join('')}</div>`;
const links = [...bar.querySelectorAll('.sec')];

let at = 0, busy = false, swiped = -Infinity, onList = false, landed = null; // swiped: when a swipe last ended (none yet: taps go through from the start)
let docked = null; // the row of every section, while a finger holds the bar (below)

// Called after each route: which section it's in, or -1 for none. list: it's
// that section's own first screen, where swiping the page moves through the book.
export function showSection(i, list = false) {
  markSection(i);
  bar.hidden = i < 0;
  if (i >= 0 && way) setTimeout(() => window.DFWayBack.showNote('rounds'), 700); // once: the way back is down here now
  onList = list;
  frame.dataset.swipe = list ? '1' : '';
  if (landed) { landed(); landed = null; }
  if (i < 0) { frame.style.transform = ''; busy = false; return; }
  at = i;
}

// The bar and its marks as soon as a section starts (Starky, 29 Nov: they
// didn't show right away when the notebook opened; as Ref has done since
// 20 Nov): not only once its screen is drawn, which waits on what comes in
// from the other notebooks. Nothing else changes until showSection.
export function markSection(i) {
  if (i < 0) return;
  bar.hidden = false;
  links.forEach((a, k) => { if (k === i) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}

// Changes the route; resolves once the new screen is on the page.
const navigate = (href) => new Promise((done) => {
  landed = done;
  location.hash = href;
  setTimeout(() => { if (landed === done) { landed = null; done(); } }, 1500);
});

async function go(dir, from = 0) {
  if (busy || isTurning()) return settle(from);
  if (dir < 0 && at === 0 && suite) { settle(from); location.hash = '#/'; return; }
  const target = at + dir;
  const t = SECTIONS[target];
  if (!t) return settle(from);
  busy = true;
  await turnTo(target, Math.sign(dir), () => navigate(t.href), from);
  busy = false;
}
const settle = (from) => settleFrame(from);

// A tap on the other section turns to it; on this one, back to the top of its page.
links.forEach((a, k) => a.addEventListener('click', (e) => {
  e.preventDefault();
  if (k !== at) go(k - at);
  else frame.querySelector('.scroll')?.scrollTo({ top: 0, behavior: 'smooth' });
}));

// One finger across the bar or the page.
function wire(el, fromPage) {
  let d = null;
  el.addEventListener('pointerdown', (e) => {
    d = null;
    if (busy || isTurning() || e.button || (fromPage && !onList)) return;
    d = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, moved: false, kind: '' };
  });
  el.addEventListener('pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    if (docked) { d = null; return; } // the held icon's row has the finger now
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 10) return;
      if (fromPage && Math.abs(dy) > Math.abs(dx)) { d = null; return; }
      d.moved = true;
      try { el.setPointerCapture(e.pointerId); } catch {}
      const dir = dx < 0 ? 1 : -1;
      d.dir = dir;
      if (SECTIONS[at + dir]) { d.kind = 'turn'; drawBeside(at + dir, dir); } // the section beside, drawn a page along
      else if (dir < 0 && at === 0 && suite) d.kind = 'shut';
      else d.kind = 'stop';
    }
    d.x = dx;
    if (d.kind === 'turn') { d.x = slideOffset(dx, d.dir, frame.offsetWidth); dragFrame(d.x); } // the page follows the finger
    if (d.kind === 'shut') { d.x = Math.max(0, dx); dragFrame(Math.min(d.x * 0.3, 60)); } // a little give, then it shuts all the way
  });
  const end = (e) => {
    if (!d || e.pointerId !== d.id) return;
    const g = d;
    d = null;
    if (!g.moved) return;
    swiped = performance.now();
    const up = e.type === 'pointerup', w = frame.offsetWidth;
    if (g.kind === 'turn') { if (up && g.x * g.dir < 0 && Math.abs(g.x) > Math.min(60, w * 0.15)) go(g.dir, g.x); else settle(g.x); } // on to it, or back
    else if (g.kind === 'shut') { if (up && g.x > 50) { dragFrame(0); location.hash = '#/'; } else settle(Math.min(g.x * 0.3, 60)); }
    // nowhere to go that way: the page stays put
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // A swipe that ends on something isn't a tap on it.
  el.addEventListener('click', (e) => { if (performance.now() - swiped < 350) { e.preventDefault(); e.stopPropagation(); } }, true);
}
wire(bar, false);
wire(frame, true);

// Held still for a moment, the icon swells into a row of every section, the
// way the Mac's Dock grows under the pointer (as in The Eye and Ref). Slide along it
// and let go on one to go there; let go without sliding and nothing changes.
// No card around the row (user, 11-12): only the icons, on a soft white haze
// so they still read over a photo.
const DOCK_SLOT = 46; // px from one icon to the next
const DOCK_PAD = 10;  // the row's padding, each side
const dock = document.createElement('div');
dock.className = 'nav-dock';
dock.setAttribute('aria-hidden', 'true');
dock.innerHTML = SECTIONS.map((s) => `<span class="nav-dock-slot"><span class="nav-dock-icon">${s.icon}</span></span>`).join('')
  + '<span class="nav-dock-label"></span>';
bar.appendChild(dock);
const dockSlots = [...dock.querySelectorAll('.nav-dock-slot')];
const dockIcons = [...dock.querySelectorAll('.nav-dock-icon')];
const dockLabel = dock.querySelector('.nav-dock-label');
let hold = null;
// Biggest under the finger, its neighbours a little, the rest as they are.
function dockShow(x) {
  const fx = x === null ? docked.centers[at] : x;
  let near = at;
  if (x !== null) {
    let best = Infinity;
    docked.centers.forEach((c, i) => { if (Math.abs(fx - c) < best) { best = Math.abs(fx - c); near = i; } });
  }
  docked.at = near;
  dockIcons.forEach((icon, i) => {
    const grow = Math.max(0, 1 - Math.abs(fx - docked.centers[i]) / (DOCK_SLOT * 1.8));
    icon.style.transform = `scale(${(1 + 0.55 * grow).toFixed(3)})`;
  });
  dockLabel.textContent = SECTIONS[near].name;
  dockLabel.style.left = `${(docked.centers[near] - docked.left).toFixed(1)}px`;
}
function openDock(h) {
  hold = null;
  if (busy || isTurning() || bar.hidden) return;
  const r = bar.getBoundingClientRect();
  const w = SECTIONS.length * DOCK_SLOT + DOCK_PAD * 2;
  const vw = window.innerWidth;
  // The section you're on sits right over the finger, as far as the screen allows.
  const left = Math.max(8, Math.min(vw - 8 - w, h.x - DOCK_PAD - (at + 0.5) * DOCK_SLOT));
  docked = { id: h.id, x0: h.x, y0: h.y, moved: false, at, left, centers: SECTIONS.map((s, i) => left + DOCK_PAD + (i + 0.5) * DOCK_SLOT) };
  dock.style.left = `${(left - r.left).toFixed(1)}px`;
  dock.style.transformOrigin = `${(h.x - left).toFixed(1)}px 100%`;
  dockSlots.forEach((slot, i) => slot.classList.toggle('is-here', i === at));
  dockShow(null);
  dock.classList.add('is-open');
  bar.classList.add('is-docked');
  try { bar.setPointerCapture(h.id); } catch {}
}
bar.addEventListener('pointerdown', (e) => {
  if (e.button || !e.isPrimary || e.target.closest('.way-back')) return;
  if (hold) clearTimeout(hold.timer);
  const h = { id: e.pointerId, x: e.clientX, y: e.clientY };
  h.timer = setTimeout(() => { if (hold === h) openDock(h); }, 380);
  hold = h;
});
// A long press on a link would bring up iOS's preview of it.
bar.addEventListener('contextmenu', (e) => e.preventDefault());
bar.addEventListener('pointermove', (e) => {
  if (hold && e.pointerId === hold.id && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) >= 8) { clearTimeout(hold.timer); hold = null; }
  if (!docked || e.pointerId !== docked.id) return;
  if (!docked.moved && Math.hypot(e.clientX - docked.x0, e.clientY - docked.y0) < 10) return;
  docked.moved = true;
  dockShow(e.clientX);
});
const dockEnd = (e) => {
  if (hold && e.pointerId === hold.id) { clearTimeout(hold.timer); hold = null; }
  if (!docked || e.pointerId !== docked.id) return;
  const { moved, at: to } = docked;
  docked = null;
  dock.classList.remove('is-open');
  bar.classList.remove('is-docked');
  swiped = performance.now(); // the icon's own tap stands down
  if (e.type === 'pointerup' && moved && to !== at) go(to - at);
};
bar.addEventListener('pointerup', dockEnd);
bar.addEventListener('pointercancel', dockEnd);
