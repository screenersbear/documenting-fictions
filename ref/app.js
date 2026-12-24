// Ref starts here. Routes: #/ shut, #/boards, #/incoming, #/folders, #/folder/<id>, #/new,
// #/board/<id>, #/ideas, #/idea/<id>, #/where.
// Set up once, before anything else: sheets above the keyboard, the iPhone's
// screen, no page zoom.
import './components/keyboard-fit.js';
import './components/screen-fit.js';
import './components/no-zoom.js';
import { refresh } from './data/library.js';
import { boardsScreen } from './pages/boards.js';
import { foldersScreen } from './pages/folders.js';
import { incomingScreen } from './pages/incoming.js';
import { ideasScreen } from './pages/ideas.js';
import { ideaScreen } from './pages/idea.js';
import { whereScreen } from './pages/where.js';
import { sectionOf, hrefFor, SECTIONS } from './data/sections.js';
import { folderScreen } from './pages/folder.js';
import { newBoardScreen } from './pages/newboard.js';
import { boardScreen, stayOnPage } from './pages/board.js';
import { setBook } from './pages/cover.js';
import { openOptions, startPage, defaultShape } from './pages/options.js';
import { startClientBoard } from './pages/client-slip.js';
import { ideaFromShelf } from './pages/idea-start.js';
import { introSeen, openIntro } from './pages/intro.js';
import { welcome } from './pages/welcome.js';
import { startGuide } from './components/guide-note.js';
import { closeAllSheets } from './components/sheet.js';
import { carryOn } from './data/tagger.js';
import { showSection, markSection } from './components/navbar.js';
import { sideOf } from './components/spread.js';
import { paintStickers } from './components/stickers.js';
import { esc } from './components/util.js';
import { tellPeople, tellPeopleFromNowOn } from './data/people-out.js';
import { keepUp, pickBoardFor } from './data/sendshoot.js';
import { attachWaiting } from './data/board-for.js';
import { takeFinals } from './data/finals-in.js';
import { takeEyeIdeas } from './data/eye-ideas-in.js';
import { takePeopleEdits } from './data/people-in.js';
import { toast } from './components/toast.js';
import { noteReturn, keepReturn } from './data/eye-return.js';
import './components/pull-shut.js';
import './components/lazy-thumbs.js';
import { startSync } from './data/sync.js';
import { whenFree } from './data/sync-shape.js';
import { askOnOpen } from './components/new-batch.js';

const view = document.getElementById('view');
const frame = document.getElementById('frame');
let destroyCurrent = null;
let token = 0;
let opened = false; // the first page of the notebook this time Ref is open
// Inside Documenting Fictions (../suite.js) the shelf is the shut notebook,
// and Options are in the menu at the top of Mood boards.
const suite = window.DF_SUITE;
document.addEventListener('click', (e) => { if (e.target.closest('[data-app-menu]')) openOptions(); });
const titleR = document.getElementById('titleR');
const titleL = document.getElementById('titleL');
const session = () => { try { return window.sessionStorage; } catch { return null; } };

async function route() {
  const mine = ++token;
  if (destroyCurrent) { destroyCurrent(); destroyCurrent = null; }
  closeAllSheets();
  document.querySelectorAll('.viewer').forEach((v) => v.remove());
  keepReturn(session(), location.hash || '#/'); // Back to The Eye lasts while that board is open
  const h = (location.hash || '#/').slice(1) || '/';
  if (suite && h === '/') { suite.home(); return; }
  const section = sectionOf(h);
  if (h !== '/') {
    frame.dataset.side = sideOf(section);
    const key = SECTIONS[section]?.key;
    titleL.textContent = key === 'boards' ? 'Mood boards' : key === 'incoming' ? 'Incoming' : '';
    titleR.textContent = key === 'tags' ? 'Tags' : key === 'ideas' ? 'Ideas' : '';
  }
  setBook(h !== '/');
  if (h === '/') { showSection(-1); return; }
  markSection(section);
  try {
    await refresh();
    if (mine !== token) return;
    let m;
    if (h === '/boards') await boardsScreen(view);
    else if (h === '/incoming') await incomingScreen(view);
    else if (h === '/folders') foldersScreen(view);
    else if (h === '/ideas') await ideasScreen(view);
    else if ((m = h.match(/^\/idea\/(.+)$/))) await ideaScreen(view, decodeURIComponent(m[1]));
    else if (h === '/where') whereScreen(view);
    else if (h === '/new') newBoardScreen(view);
    else if ((m = h.match(/^\/folder\/(.+)$/))) folderScreen(view, decodeURIComponent(m[1]));
    else if ((m = h.match(/^\/board\/(.+)$/))) {
      const destroy = await boardScreen(view, decodeURIComponent(m[1]));
      if (mine !== token) destroy(); else destroyCurrent = destroy;
    } else location.hash = '#/boards';
    if (mine === token) showSection(section, h === '/boards' || h === '/incoming' || h === '/folders' || h === '/ideas');
    // Each time Ref opens, once its first page is up: anything new from your photos? (components/new-batch.js)
    if (mine === token && !opened) { opened = true; setTimeout(() => askOnOpen({ firstVisit: firstOpen, handedOff }), 1000); }
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="screen"><p class="note center">Something went wrong. ${esc(e.message || 'Try reloading.')}</p></div>`;
  }
}

window.addEventListener('hashchange', route);
// ?board=<id>: The Eye's Open in Ref, straight to that board (and with
// &shoot=<id>, its back goes to that shoot, data/eye-return.js). ?client=<link
// id>: Rounds' OPEN on a yes, to the board for them (started if it isn't).
// ?pickFor=<shoot id>: The Eye's FROM REF, a board to pick for that shoot.
// ?idea=1 or ?idea=<words> (&dream=<id>): the shelf's pencil, a new idea.
const client = suite && suite.get('client');
const pickFor = suite && suite.get('pickFor');
const ideaAsk = suite && suite.get('idea');
const handedOff = !!(suite && (suite.handedOff || client || pickFor || ideaAsk));
const firstOpen = suite ? suite.firstVisit : !introSeen(); // the first visit's cards come up instead
if (suite && suite.get('board')) {
  noteReturn(session(), suite.get('board'), suite.get('shoot') || '');
  history.replaceState(null, '', `#/board/${encodeURIComponent(suite.get('board'))}`);
}
else if (client || pickFor) history.replaceState(null, '', '#/boards');
else if (ideaAsk) history.replaceState(null, '', '#/ideas');
else if (suite && (location.hash || '#/') === '#/') history.replaceState(null, '', hrefFor(suite.at));
else if (!suite && startPage() && (location.hash || '#/') === '#/') history.replaceState(null, '', startPage());
// Ref tells the one list of people its boards, now and after each change.
tellPeopleFromNowOn();
tellPeople(3000);
route().then(() => {
  if (client) startClientBoard(client, defaultShape()).catch(console.error);
  else if (pickFor) pickBoardFor(pickFor).catch(console.error);
  else if (ideaAsk) ideaFromShelf(ideaAsk, suite.get('dream') || '').catch(console.error);
  // Once the notebook is on screen: finals sent from The Eye come in, what's
  // in new photos is found, then any sent board changed elsewhere is drawn again.
  setTimeout(() => takeFinals().then(async (n) => {
    if (!n) return;
    await refresh();
    if (/^#\/(folders|folder\/)/.test(location.hash)) route(); // the tags as they are now
    toast(`${n} ${n === 1 ? 'final' : 'finals'} from The Eye came in`);
    carryOn();
  }).catch(console.error), 1200);
  setTimeout(carryOn, 2500);
  // Someone renamed on their person page or in Rounds: their boards follow
  // (a board on a shoot is drawn again with its new name).
  setTimeout(() => takePeopleEdits().then((changed) => {
    changed.forEach((b) => keepUp(b.id));
    const open = changed.some((b) => (location.hash || '') === `#/board/${encodeURIComponent(b.id)}`);
    if (open || (changed.length && /^#\/(boards|incoming)?$/.test(location.hash || '#/'))) route();
  }).catch(console.error), 1800);
  setTimeout(() => keepUp(), 4000);
  // Then boards waiting on someone go on, once that person has a shoot.
  setTimeout(() => attachWaiting().catch(console.error), 4500);
  // The boards, the same on the phone and the Mac (data/sync.js): drawn again when the other side's come in.
  // Once that's settled, The Eye's own ideas, one time (data/eye-ideas-in.js).
  // Reading it all takes a moment: a sheet opened since stays open, and the page waits for it.
  startSync(() => { refresh().then(() => whenFree(() => { stayOnPage(); route(); }, document)).catch(console.error); }, () => takeEyeIdeas().then(async (n) => {
    if (!n) return;
    await refresh();
    if (location.hash === '#/ideas' && !document.querySelector('.sheet-overlay')) route();
    toast(`${n} ${n === 1 ? 'idea' : 'ideas'} from The Eye ${n === 1 ? 'is' : 'are'} in Ideas`);
    carryOn();
  }).catch(console.error));
});
// The first launch: the cards on how it works. Inside Documenting Fictions,
// first how to get back to the shelf, and the cards only if they're wanted.
// Then, with no photos in yet, a walk through bringing them into Incoming (user, 11-20).
if (suite) { if (suite.firstVisit) setTimeout(() => { if (!document.querySelector('.sheet-overlay')) welcome('Ref', () => openIntro(startGuide), startGuide); }, 900); }
else if (!introSeen()) setTimeout(() => { if (!document.querySelector('.sheet-overlay')) openIntro(startGuide); }, 1200);
paintStickers().catch(console.error);

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});

// Always upright. Where the browser allows a web app to hold the screen this
// asks quietly, and says nothing if it can't.
const holdUpright = () => { try { screen.orientation?.lock?.('portrait').catch(() => {}); } catch {} };
holdUpright();
document.addEventListener('visibilitychange', () => { if (!document.hidden) holdUpright(); });
