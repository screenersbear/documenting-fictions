// Keeping Layouts' drafts the same on every device (the phone, the Mac): the
// drafts and the photos placed in them go to layouts/layouts.json in the
// private sync repository seconds after each save, and each of those photos' pictures goes once, at the size
// it's edited at, as layouts/photos/<id>.jpg; the other devices' changes and
// pictures come in on their own (shared/data/sync-run.js and sync-photos.js).
// The rest of each tray stays on its device (Starky, 2026-12-03;
// data/sync-shape.js). With no sync key (Rounds' Options) nothing happens.
import * as db from './db.js';
import { stillsFromBytes } from './photos.js';
import { SYNC_STORES, syncLists, syncFresh, syncChanges, nothingToWrite, syncBusy, touchesLayout, travellingIds, photoToSynced, movingCounts } from './sync-shape.js';
import { openLayout, comeBackTo } from './open-layout.js';
import { toast } from '../components/toast.js';

const parts = () => window.DFSyncParts;
// Whether the open layout can be drawn again: no hand on it just now, no photos on their way into it.
const handsOff = (open) => open.free() && parts().quietFor(2000);
const WAITING = 'waiting-contact-sheet';
// A photo whose details came before its picture waits here (in this device's
// sync database), and still counts as here when this device sends its copy.
const waitingList = async () => (await parts().getMeta(WAITING, {})) || {};

const source = {
  app: 'contact-sheet',
  file: 'layouts/layouts.json',
  stores: SYNC_STORES,
  read: async () => {
    const lists = syncLists(await db.listForSync());
    const waiting = Object.values(await waitingList()).filter((ph) => !lists.photos.some((x) => String(x.id) === String(ph.id)));
    return { ...lists, photos: [...lists.photos, ...waiting.map(photoToSynced)] };
  },
  fresh: () => false, // set once the records are read (below)
  // Waits for the next turn while a sheet is open or a box has the cursor; and,
  // when it changes the layout open on screen, until no hand has been on it
  // for a moment (it saves itself just after a change). That layout is then
  // drawn again from the new copy, at the slide it was on.
  apply: async (data) => {
    const lists = await db.listForSync();
    const changes = syncChanges(lists, data, parts().same);
    const open = openLayout();
    const forOpen = !!open && touchesLayout(changes, open.id);
    if (syncBusy(document) || (forOpen && !handsOff(open))) throw new (parts().SyncError)('Waiting for you to finish. It syncs again in a few seconds.', 'busy');
    const here = new Set(lists.photos.map((ph) => String(ph.id)));
    const waiting = await waitingList();
    for (const ph of changes.put.photos.filter((x) => !here.has(String(x.id)))) waiting[ph.id] = ph;
    for (const id of changes.gone.projects) for (const k of Object.keys(waiting)) if (String(waiting[k].projectId) === id) delete waiting[k];
    changes.put.photos = changes.put.photos.filter((x) => here.has(String(x.id)));
    await parts().setMeta(WAITING, waiting);
    if (forOpen) open.letGo();
    try {
      if (!nothingToWrite(changes)) await db.applySynced(changes);
    } finally { if (forOpen) drawOpen(open); }
  },
};

const pics = {
  app: 'contact-sheet',
  folder: 'layouts/photos',
  listed: async () => { const { projects, photos } = await db.listForSync(); return [...new Set(projects.flatMap((p) => travellingIds(p, photos)))]; },
  here: () => db.previewIds(),
  read: (id) => db.getPreviewBytes(id),
  // A picture from another device: its details (waiting) and pictures, kept together. False: no details here, so it wasn't kept.
  keep: async (id, bytes) => {
    const waiting = await waitingList();
    const rec = waiting[id];
    if (!rec) return false;
    await db.keepFetched({ ...rec, ...(await stillsFromBytes(bytes)) });
    delete waiting[id];
    await parts().setMeta(WAITING, waiting);
    came.add(String(rec.projectId));
    return true;
  },
};

// Layouts whose pictures came in, not on screen yet.
const came = new Set();
let onScreen = () => {};
function drawOpen(open) {
  came.delete(String(open.id));
  comeBackTo(open.id, open.slide());
  onScreen(true);
}
// The open layout, once pictures of its own have come: drawn again as above.
function showCame() {
  const open = openLayout();
  for (const id of came) if (!open || id !== String(open.id)) came.delete(id);
  if (!came.size || syncBusy(document) || !handsOff(open)) return;
  open.letGo();
  drawOpen(open);
}

// One turn: the words, then pictures each way (more: some still to move, so
// the next turn starts at once), whatever is open (Starky, 22 Dec: opening
// the app is enough to load everything; it used to wait for the layout to be
// shut). Only taking the words in waits (apply, above).
async function turn() {
  const lists = await db.listForSync();
  source.fresh = () => syncFresh(lists);
  let r;
  try {
    r = await window.DFSync.syncNow(source);
  } catch (err) {
    // The words didn't go this turn (both devices writing at once, say):
    // the pictures still move, so a clash never holds them up (12 Dec).
    await window.DFSync.movePhotos(pics).then(sayMoved, () => null);
    throw err;
  }
  if (r.off) return r;
  const p = sayMoved(await window.DFSync.movePhotos(pics));
  showCame();
  return { ...r, came: r.changedHere || p.got > 0, more: p.more };
}

// Pictures moved: the rows' "photos on their way" counts are looked at again.
function sayMoved(p) {
  if (p && (p.sent > 0 || p.got > 0)) window.dispatchEvent(new CustomEvent('df-layout-photos-moved'));
  return p;
}

// How many of each layout's photos are still moving between devices, by
// layout id (data/sync-shape.js); nothing with no sync key.
export async function movingNow() {
  if (!parts() || !parts().syncKey || !(await parts().syncKey())) return {};
  const [{ projects, photos }, here, sent] = await Promise.all([db.listForSync(), db.previewIds(), parts().getMeta('sent-contact-sheet', [])]);
  return movingCounts(projects, here, sent, photos);
}

let auto = null;
let owed = false; // something came in that the screen doesn't show yet
let saidKey = false; // a key GitHub turned down is said once, not every turn

// Starts sync; onCame() draws the screen again when anything came in
// (onCame(true): the layout open on screen too).
export function startSync(onCame) {
  if (!window.DFSync || !window.DFSync.movePhotos || auto) return;
  onScreen = onCame;
  auto = window.DFSync.autoSync(turn, (r) => {
    if (r.error) {
      if (r.error.kind === 'auth' && !saidKey) { saidKey = true; toast(`Sync: ${r.error.message}`, { ms: 6000 }); }
      return;
    }
    // Not over a sheet that's open or a box being typed in: Home is drawn
    // again on the first turn after (24 Dec: it shut the sheet).
    owed = owed || !!r.came;
    if (owed && !syncBusy(document)) { owed = false; onCame(); }
  });
  // The Mac app's window closing while a layout is open: the layout is shut,
  // as the back button would, so its words go with its photos (14 Dec).
  if (parts()) parts().onClosing = () => { if ((location.hash || '').startsWith('#/edit/')) location.hash = '#/contents'; };
  db.onSaved(() => auto.soon());
  window.addEventListener('hashchange', () => auto.soon()); // a layout shut: its changes go
}
