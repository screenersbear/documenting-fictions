// Rounds starts here. Routes: #/today, #/people, #/promises, #/person/<id>,
// #/dream (the Dream list, from People since 18 Dec; #/dream-add, from the
// shelf's pencil, opens it ready for a name), #/messages (your
// messages, from Options since 21 Nov).
// Inside the suite, #/ goes back to the shelf.
// Set up once, before anything else: sheets above the keyboard, the iPhone's
// screen, no page zoom.
import './components/keyboard-fit.js';
import './components/screen-fit.js';
import './components/no-zoom.js';
import { closeAllSheets } from './components/sheet.js';
import { hideToast } from './components/toast.js';
import { showSection, markSection } from './components/navbar.js';
import { sawSection, keepList, markList, dropList } from './components/list-pane.js';
import { allCardsShow } from './pages/today-stacked.js';
import { todayScreen } from './pages/today.js';
import { esc } from './components/util.js';
import { drawSection } from './pages/sections.js';
import { personScreen } from './pages/person.js';
import { messagesScreen } from './pages/messages.js';
import { dreamScreen } from './pages/dream.js';
import { openOptions } from './pages/options.js';
import { introSeen, openIntro } from './pages/intro.js';
import { welcome, offerTour } from './pages/welcome.js';
import { bringInFromEye, deliveriesFromEye, yearsFromEye } from './data/eye.js';
import { takeFromLayouts } from './data/from-layouts.js';
import { takeAsks } from './data/asks.js';
import { takePeopleEdits, tellPeople, tellPeopleFromNowOn } from './data/people-out.js';
import { startAutoSync, request } from './data/auto-sync.js';
import { syncConfig } from './data/sync.js';
import { refreshDreamCopy } from './data/dream-store.js';
import { tidyPeople } from './data/tidy-store.js';

const view = document.getElementById('view');
const suite = window.DF_SUITE;
const SECTION = { '/today': 0, '/people': 1, '/promises': 2 };
// The section a route is in, or -1 for none. On its own, Rounds opens on Today.
const sectionOf = (h) => (h in SECTION ? SECTION[h] : h.startsWith('/person/') || h.startsWith('/dream') ? 1 : h === '/' && !suite ? 0 : -1);
const routeNow = () => (location.hash || '#/').slice(1) || '/';
let token = 0;

async function route() {
  const mine = ++token;
  closeAllSheets();
  hideToast(); // its UNDO belongs to the page it came up on
  const h = routeNow();
  if (h === '/') {
    if (suite) suite.home(); else location.replace('#/today');
    return;
  }
  markSection(sectionOf(h));
  let m;
  try {
    if (h in SECTION) {
      dropList();
      await drawSection(SECTION[h], view);
      if (mine === token) { sawSection(SECTION[h]); showSection(SECTION[h], true); }
    } else if ((m = h.match(/^\/person\/(.+)$/))) {
      const id = decodeURIComponent(m[1]);
      // On a wide window the list it was opened from stays in view beside it (components/list-pane.js).
      const kept = keepList(id, () => personScreen(view, id).then(() => view.querySelector('.screen')?.classList.add('still')));
      await personScreen(view, id);
      await kept;
      if (mine === token) { showSection(1); markList(); }
    } else if (h === '/dream' || h === '/dream-add') {
      const add = h === '/dream-add';
      if (add) history.replaceState(null, '', '#/dream'); // once: a reload is just the list
      dropList();
      await dreamScreen(view, { add: add && mine === token });
      if (mine === token) showSection(1);
    } else if (h === '/messages') {
      dropList();
      await messagesScreen(view);
      if (mine === token) showSection(-1);
    } else location.replace('#/today');
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="screen"><div class="scroll"><p class="note">Something went wrong. ${esc(e.message || 'Try reloading.')}</p></div></div>`;
  }
}

// The band's notebooks button: back to the shelf. Options: from the menu ring.
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-books]')) location.hash = '#/';
  else if (e.target.closest('[data-app-menu]')) openOptions(redrawSoon, onSynced);
});
// A change made in Options shows once its sheets have closed.
let waiting = null;
function redrawSoon() {
  if (waiting) return;
  waiting = setInterval(() => {
    if (document.querySelector('.sheet-overlay')) return;
    clearInterval(waiting);
    waiting = null;
    route();
  }, 200);
}

// After each sync (data/auto-sync.js): changes from the repository show once
// no sheet is open (the Dream list's copy for Ref too). What went wrong is
// shown in Options, Sync.
function onSynced(r) {
  // (A key or repository that's wrong won't mend by waiting: they come in.)
  if (bringDue && (!r.error || ['auth', 'repo', 'file'].includes(r.error.kind))) { bringDue = false; bringNow(); }
  if (r.error) return;
  if (r.changedHere) { refreshDreamCopy(); redrawSoon(); }
}

window.addEventListener('hashchange', route);
// Opened at a person from their page on the shelf (?person=<id>; with
// &moment=1 ADD A MOMENT opens there, with &said=<line> What you said for
// one of their moves), or at their move from The Eye's Say
// thanks (&move=1: the move opens there).
if (suite && suite.get && suite.get('person')) {
  for (const [param, key] of [['move', 'rounds-open-move'], ['moment', 'rounds-open-moment']]) {
    if (suite.get(param)) { try { sessionStorage.setItem(key, suite.get('person')); } catch (e) { /* the person page, then */ } }
  }
  // A move tapped there (&said=<its line>): What you said opens for it.
  if (suite.get('said')) { try { sessionStorage.setItem('rounds-open-said', suite.get('said')); } catch (e) { /* the person page, then */ } }
  history.replaceState(null, '', `#/person/${encodeURIComponent(suite.get('person'))}`);
}
else if ((location.hash || '#/') === '#/') history.replaceState(null, '', suite && suite.at ? `#/${suite.at}` : '#/today');
// People from The Eye's shoots, and the people in posts shared from
// Layouts, come in first (and A year since for a shoot whose year came),
// then the notebook's drawn; and again whenever Rounds comes back on screen.
// One after the other: both can change the same person. A name changed on
// the person page on the shelf comes in before them. On its own, Rounds has
// no other notebooks, so nothing comes in (rounds/STANDALONE.md).
const bringIn = suite
  ? async () => (await takePeopleEdits().catch(() => 0)) + (await bringInFromEye()) + (await deliveriesFromEye()) + (await yearsFromEye()) + (await takeFromLayouts()) + (await takeAsks().catch(() => 0))
  : async () => 0;
// With sync on, they come in only once a sync has gone through: another device
// may have brought in the same people already, and thanked them, and planning
// it all again here would undo that everywhere (24 Dec). Offline, they wait.
let bringDue = false;
const bringNow = () => bringIn().then((n) => { if (n && !document.querySelector('.sheet-overlay')) route(); }).catch(console.error);
const bringWhenSynced = async () => { bringDue = !!(await syncConfig().catch(() => null)); return bringDue; };
// Rounds tells the one list of people its people, now and after each change.
tellPeopleFromNowOn();
tellPeople(3000);
markSection(sectionOf(routeNow())); // while what the other notebooks have for Rounds comes in
refreshDreamCopy();
tidyPeople().catch(console.error).then(async () => { if (!(await bringWhenSynced())) await bringIn(); }).catch(console.error).finally(() => { route(); startAutoSync(onSynced); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden || document.querySelector('.sheet-overlay')) return;
  bringWhenSynced().then((wait) => { if (wait) request(0); else bringNow(); });
});
// The first launch: inside the suite, how to get back to the shelf (and the
// cards if they're wanted); on its own, an offer of the cards.
if (suite) { if (suite.firstVisit) setTimeout(() => { if (!document.querySelector('.sheet-overlay')) welcome('Rounds', openIntro); }, 900); }
else if (!introSeen()) setTimeout(() => { if (!document.querySelector('.sheet-overlay')) offerTour(openIntro); }, 1200);

// Today shows every card on a big monitor and one at a time under it: drawn again as the window crosses over.
let allCards = allCardsShow();
window.addEventListener('resize', () => {
  if (allCardsShow() === allCards) return;
  allCards = !allCards;
  if (routeNow() === '/today') todayScreen(view, { again: true }).then(() => view.querySelector('.screen')?.classList.add('still'));
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
