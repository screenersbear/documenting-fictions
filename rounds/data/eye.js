// Reading The Eye, never changing it (inside the suite only): its shoots (kept in localStorage) and
// its talent photos (in its own database). These few lines are Rounds' own:
// of the suite's shared data it loads only the hand-offs (df-links), not
// The Eye's backup code. The two notebooks share a website, inside the suite
// and out. What came in is noted in df-links (a 'people' link per shoot),
// for the shoot's record in The Eye (PASSED ON); with The shoot's people
// switched off (HOW THEY CONNECT), new shoots are passed by. A year after
// a shoot is delivered, its people get A year since (data/year-since.js),
// with one of its finals. Once it's delivered, its talent get Follow up on
// the photos (data/after-delivery.js).
import { bringIn, eyeId } from './eye-people.js';
import { latePeople, knownFrom } from './late-people.js';
import { takeYears } from './year-since.js';
import { takeDeliveries } from './after-delivery.js';
import { listPeople, savePeople, listMoves, goneIds, getSetting, setSetting } from './db.js';
import { dayOf } from './dates.js';

const EYE_STATE = 'dailies_state_v1';
const EYE_PHOTOS = 'starky-moodboards';
// On its own (no ../suite.js), Rounds has no The Eye beside it: no shoots,
// no photos (rounds/STANDALONE.md), and The Eye's database is never opened.
const alone = () => !window.DF_SUITE;

export function eyeShoots() {
  if (alone()) return [];
  try {
    const state = JSON.parse(localStorage.getItem(EYE_STATE) || 'null');
    return state && Array.isArray(state.shoots) ? state.shoots : [];
  } catch { return []; }
}

// Who was on each shoot seen before, for those from before Rounds kept it:
// from the names noted for the shoot's record in The Eye.
async function knownOn(shoots, seen) {
  const known = { ...(await getSetting('eyeOn', {})) };
  const missing = shoots.filter((s) => s && seen.includes(s.id) && !known[s.id]);
  if (!missing.length) return known;
  const D = window.DFData;
  const notes = D && D.linksWhere ? await D.linksWhere({ fromApp: 'the-eye', type: 'people' }).catch(() => []) : [];
  for (const s of missing) known[s.id] = knownFrom(s, notes.find((l) => l.fromId === s.id)?.names);
  return known;
}

// People from shoots captured since last time (data/eye-people.js), and
// anyone added since to a shoot seen before (data/late-people.js).
export async function bringInFromEye() {
  const shoots = eyeShoots();
  if (!shoots.length) return 0;
  const [people, seen, gone] = await Promise.all([listPeople(), getSetting('eyeSeen', []), goneIds()]);
  const { late, known } = latePeople(shoots, seen, await knownOn(shoots, seen));
  const { changed, seen: now, brought } = bringIn(people, shoots, seen, dayOf(), eyeId, { late, gone });
  const on = !window.DFConnect || window.DFConnect.connectOn('people');
  if (on && changed.length) await savePeople(changed);
  if (now.length !== seen.length) await setSetting('eyeSeen', now);
  if (Object.keys(known).length) await setSetting('eyeOn', known);
  if (on) await notePeople(brought).catch(() => {});
  return on ? changed.length : 0;
}

// A year since: the shoots whose year came since last time (with The
// shoot's people switched off, passed by too).
export async function yearsFromEye() {
  const shoots = eyeShoots();
  if (!shoots.length) return 0;
  const [people, seen, lines] = await Promise.all([listPeople(), getSetting('yearSeen', []), listMoves()]);
  const { changed, seen: now } = takeYears(people, shoots, dayOf(), seen, lines);
  const on = !window.DFConnect || window.DFConnect.connectOn('people');
  if (on && changed.length) await savePeople(changed);
  if (now.length !== seen.length) await setSetting('yearSeen', now);
  return on ? changed.length : 0;
}

// Follow up on the photos: the shoots delivered since last time (with The
// shoot's people switched off, passed by too).
export async function deliveriesFromEye() {
  const shoots = eyeShoots();
  if (!shoots.length) return 0;
  const [people, seen, lines] = await Promise.all([listPeople(), getSetting('deliveredSeen', []), listMoves()]);
  const { changed, seen: now } = takeDeliveries(people, shoots, dayOf(), seen, lines);
  const on = !window.DFConnect || window.DFConnect.connectOn('people');
  if (on && changed.length) await savePeople(changed);
  if (now.length !== seen.length) await setSetting('deliveredSeen', now);
  return on ? changed.length : 0;
}

// Each shoot's people, noted for its record in The Eye.
async function notePeople(brought) {
  const D = window.DFData;
  if (!D || !D.saveLink) return;
  for (const b of brought) {
    const [had] = await D.linksWhere({ fromApp: 'the-eye', fromId: b.shootId, type: 'people' });
    await D.saveLink({ ...(had || {}), fromApp: 'the-eye', fromId: b.shootId, toApp: 'rounds', toId: '', type: 'people', title: b.title, names: b.names });
  }
}

// A talent photo, or a shoot's first final, as The Eye keeps it ('' when there's none). Opened the
// way The Eye opens it (version 1, with its one store), so it's never left
// without that store if Rounds happens to open it first.
export function eyePhoto(key) {
  return new Promise((done) => {
    if (alone()) { done(''); return; }
    let req;
    try { req = indexedDB.open(EYE_PHOTOS, 1); } catch { done(''); return; }
    req.onupgradeneeded = () => req.result.createObjectStore('images');
    req.onerror = () => done('');
    req.onblocked = () => done('');
    req.onsuccess = () => {
      const db = req.result;
      try {
        const get = db.transaction('images').objectStore('images').get(key);
        get.onsuccess = () => { const v = get.result; db.close(); done((Array.isArray(v) && v[0] && (typeof v[0] === 'string' ? v[0] : v[0].src)) || ''); };
        get.onerror = () => { db.close(); done(''); };
      } catch { db.close(); done(''); }
    };
  });
}
