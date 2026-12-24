// Keeping Ref's mood boards the same on every device (the phone, the Mac):
// the boards and ideas and the photos on them go to ref/ref.json in the private sync
// repository seconds after each save, and each of those photos' pictures goes
// once as ref/photos/<id>.jpg; the other devices' changes and pictures come in
// on their own (shared/data/sync-run.js and sync-photos.js). The library
// itself stays on each device (Starky, 2026-12-03; data/sync-shape.js), all
// but his reference library, which goes whole in ref/library.json (23 Dec;
// data/reference-shape.js), its pictures in packs (data/reference-fetch.js).
// With no sync key (Rounds' Options) nothing happens at all.
import * as db from './db.js';
import { remakeThumb } from './photos.js';
import { SYNC_STORES, syncLists, syncFresh, syncChanges, nothingToWrite, syncBusy, travellingPhotoIds } from './sync-shape.js';
import { REFERENCE_STORES, referenceLists, referencesFresh, referenceChanges, noReferenceChanges, referencesDue, referenceMark } from './reference-shape.js';
import { isReferenceId } from './reference-packs.js';
import { fetchReferences } from './reference-fetch.js';
import { lookAtEye } from './eye-shoots.js';
import { toast } from '../components/toast.js';

// The boards, the ideas and the notebook's own photos.
const readAll = async () => ({ ...await db.listForSync(['boards', 'ideas']), photos: await db.listOwnPhotos() });

const source = {
  app: 'ref',
  file: 'ref/ref.json',
  stores: SYNC_STORES,
  read: async () => syncLists(await readAll()),
  fresh: () => false, // set once the records are read (below)
  // Waits for the next turn while something is open over the page, or a hand
  // was on it a moment ago (a board saves itself just after a change, and
  // would write its old copy back). The page is drawn again at once.
  apply: async (data) => {
    const { same, quietFor, SyncError } = window.DFSyncParts;
    if (syncBusy(document) || !quietFor(1500)) throw new SyncError('Waiting for you to finish. It syncs again in a few seconds.', 'busy');
    const changes = syncChanges(await readAll(), data, same);
    if (nothingToWrite(changes)) return;
    await db.applySynced(changes);
    drawAgain();
  },
};

// His reference library, in a file of its own.
const references = {
  app: 'ref-library',
  file: 'ref/library.json',
  stores: REFERENCE_STORES,
  read: async () => referenceLists(await db.listForSync(REFERENCE_STORES)),
  fresh: () => false, // set once the records are read (below)
  apply: async (data) => {
    const { same, quietFor, SyncError } = window.DFSyncParts;
    if (syncBusy(document) || !quietFor(1500)) throw new SyncError('Waiting for you to finish. It syncs again in a few seconds.', 'busy');
    const changes = referenceChanges(await db.listForSync([...REFERENCE_STORES, 'boards', 'ideas']), data, same);
    if (noReferenceChanges(changes)) return;
    await db.applySynced(changes);
    drawAgain();
  },
};
let looked = 0; // when the references were last looked at
let saved = false; // something was saved here since
let agreed = ''; // the references here and the file's version, when both last matched
async function referenceTurn() {
  if (!referencesDue(saved, looked, Date.now())) return;
  saved = false;
  const cfg = await window.DFSyncParts.syncKey();
  // Asking for a file that hasn't changed costs GitHub nothing (sync-github.js).
  const now = async () => {
    const lists = await db.listForSync(REFERENCE_STORES);
    references.fresh = () => referencesFresh(lists);
    return `${(await window.DFSyncParts.readFile(cfg, references.file)).sha}\n${referenceMark(lists)}`;
  };
  try {
    if ((await now()) !== agreed) {
      const r = await window.DFSync.syncNow(references);
      agreed = r.sent ? '' : await now(); // sent: looked at once more, a minute on
    }
    looked = Date.now();
  } catch (err) {
    saved = true; // tried again next turn
    if (err.kind !== 'busy') throw err;
  }
}

const pics = {
  app: 'ref',
  folder: 'ref/photos',
  // The photos on boards and ideas; a reference's picture comes in its pack.
  listed: async () => [...travellingPhotoIds(await db.listBoards(), await db.listIdeas())].filter((id) => !isReferenceId(id)),
  here: () => db.fileIds(),
  read: (id) => db.getFullBytes(id),
  // A picture from another device: kept, then its small picture made here.
  keep: async (id, bytes) => {
    const full = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    await db.keepFetched(id, full, null);
    const thumb = await remakeThumb(id).catch(() => null);
    if (thumb) await db.keepFetched(id, full, thumb);
  },
};

// One turn: the words, then pictures each way (more: some still to move, so
// the next turn starts at once), whatever is open (Starky, 22 Dec: opening
// the app is enough to load everything; it used to wait for a sheet to
// close). Only taking the words in waits (apply, above).
async function turn() {
  const lists = await db.listForSync(['boards', 'ideas']);
  source.fresh = () => syncFresh(lists);
  let r;
  try {
    r = await window.DFSync.syncNow(source);
  } catch (err) {
    if (err.kind !== 'busy') throw err;
    const moved = await window.DFSync.movePhotos(pics);
    owed = owed || moved.got > 0;
    throw err;
  }
  firstTurn();
  if (r.off) return r;
  await referenceTurn();
  // Which board is on which shoot, and how those shoots are doing.
  const links = await window.DFSyncParts.linkTurn().catch(() => ({}));
  const eye = await lookAtEye().catch(() => false);
  owed = owed || !!links.changed || eye;
  const p = await window.DFSync.movePhotos(pics);
  owed = owed || p.got > 0;
  if (owed && !syncBusy(document) && window.DFSyncParts.quietFor(1500)) drawAgain();
  const refs = await fetchReferences(); // these show as they come (components/lazy-thumbs.js)
  return { ...r, more: p.more || refs.more || !!links.more };
}

let owed = false; // something came in that the page doesn't show yet
let onScreen = () => {};
function drawAgain() {
  owed = false;
  onScreen();
}

let auto = null;
let first = null;
function firstTurn() { const run = first; first = null; if (run) run(); }
let told = false; // a key GitHub turned down is said once, not every turn

// Starts sync; onCame() draws the screen again when anything came in.
// onFirst() runs once, when the first turn has the other devices' changes
// in (or at once with no sync here).
export function startSync(onCame, onFirst = () => {}) {
  if (auto) return;
  first = onFirst;
  if (!window.DFSync || !window.DFSync.movePhotos) { firstTurn(); return; }
  onScreen = onCame;
  auto = window.DFSync.autoSync(turn, (r) => {
    if (r.error && r.error.kind === 'auth' && !told) { told = true; toast(`Sync: ${r.error.message}`, { ms: 6000 }); }
  });
  db.onSaved(() => { saved = true; auto.soon(); });
}
