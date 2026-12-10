// Keeping Ref's mood boards the same on every device (the phone, the Mac):
// the boards and ideas and the photos on them go to ref/ref.json in the private sync
// repository seconds after each save, and each of those photos' pictures goes
// once as ref/photos/<id>.jpg; the other devices' changes and pictures come in
// on their own (shared/data/sync-run.js and sync-photos.js). The library
// itself stays on each device (Starky, 2026-12-03; data/sync-shape.js). With
// no sync key (Rounds' Options) nothing happens at all.
import * as db from './db.js';
import { remakeThumb } from './photos.js';
import { SYNC_STORES, syncLists, syncFresh, syncChanges, nothingToWrite, syncBusy, travellingPhotoIds } from './sync-shape.js';
import { toast } from '../components/toast.js';

const source = {
  app: 'ref',
  file: 'ref/ref.json',
  stores: SYNC_STORES,
  read: async () => syncLists(await db.listForSync(SYNC_STORES)),
  fresh: () => false, // set once the records are read (below)
  apply: async (data) => {
    const changes = syncChanges(await db.listForSync(SYNC_STORES), data, window.DFSyncParts.same);
    if (!nothingToWrite(changes)) await db.applySynced(changes);
  },
};

const pics = {
  app: 'ref',
  folder: 'ref/photos',
  listed: async () => [...travellingPhotoIds(await db.listBoards(), await db.listIdeas())],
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

// One turn: the words, then pictures each way (more: some still to move, so the next turn starts at once). Waits while a sheet or a
// photo is open or a box has the cursor. True when anything came in.
async function turn() {
  if (syncBusy(document)) return { off: true };
  const lists = await db.listForSync(['boards', 'ideas']);
  source.fresh = () => syncFresh(lists);
  const r = await window.DFSync.syncNow(source);
  if (r.off) return r;
  const p = await window.DFSync.movePhotos(pics);
  return { ...r, came: r.changedHere || p.got > 0, more: p.more };
}

let auto = null;
let told = false; // a key GitHub turned down is said once, not every turn

// Starts sync; onCame() draws the screen again when anything came in.
export function startSync(onCame) {
  if (!window.DFSync || !window.DFSync.movePhotos || auto) return;
  auto = window.DFSync.autoSync(turn, (r) => {
    if (r.error) {
      if (r.error.kind === 'auth' && !told) { told = true; toast(`Sync: ${r.error.message}`, { ms: 6000 }); }
      return;
    }
    if (r.came) onCame();
  });
  db.onSaved(() => auto.soon());
}
