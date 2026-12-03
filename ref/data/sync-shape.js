// Ref's records as they travel between devices (data/sync.js). Starky's
// choice (2026-12-03): the mood boards, with the photos placed on them; never
// the library itself. So a photo travels only while it's on a board, and
// without what's his library's own (its folders and favorite), which each
// device keeps. Its picture travels on its own (shared sync-photos.js). A
// photo is never taken out of a library by sync: taken off every board, it
// just stops travelling. Plain functions, unit tested.

export const SYNC_STORES = ['boards', 'photos'];
const OWN = ['folderIds', 'favorite', 'thumb']; // a photo's library fields, kept by each device

// The ids of the photos on any of these boards.
export function boardPhotoIds(boards) {
  const ids = new Set();
  for (const b of Array.isArray(boards) ? boards : []) {
    for (const pg of Array.isArray(b && b.pages) ? b.pages : []) {
      for (const im of Array.isArray(pg && pg.images) ? pg.images : []) if (im && im.id != null) ids.add(String(im.id));
    }
  }
  return ids;
}

// A photo as it travels: without its library fields.
export function toSynced(rec) {
  const out = { ...rec };
  for (const k of OWN) delete out[k];
  return out;
}

// A photo back as Ref keeps it: this device's library fields if it has the
// photo, otherwise in no folder (Incoming) and not a favorite.
export function fromSynced(rec, had) {
  const out = { ...rec, folderIds: had && Array.isArray(had.folderIds) ? had.folderIds : [], favorite: !!(had && had.favorite) };
  if (had && 'thumb' in had) out.thumb = had.thumb;
  return out;
}

// What travels from here: { boards, photos } with only the photos on boards.
export function syncLists(lists) {
  const boards = Array.isArray(lists.boards) ? lists.boards : [];
  const on = boardPhotoIds(boards);
  const photos = (Array.isArray(lists.photos) ? lists.photos : []).filter((p) => on.has(String(p.id))).map(toSynced);
  return { boards, photos };
}

// True while Ref has no boards yet: a new device joining takes the synced copy as it is.
export const syncFresh = (lists) => !(lists.boards || []).length;

// What to write so this device holds `data`: { put: { boards, photos },
// gone: { boards: [ids], photos: [] } }. Photos are only added or updated.
// lists: what's here now. same(a, b): equal data.
export function syncChanges(lists, data, same) {
  const boardsHere = new Map((lists.boards || []).map((b) => [String(b.id), b]));
  const photosHere = new Map((lists.photos || []).map((p) => [String(p.id), p]));
  const boards = Array.isArray(data.boards) ? data.boards : [];
  const keep = new Set(boards.map((b) => String(b.id)));
  const putBoards = boards.filter((b) => !boardsHere.has(String(b.id)) || !same(boardsHere.get(String(b.id)), b));
  const putPhotos = (Array.isArray(data.photos) ? data.photos : [])
    .filter((p) => { const had = photosHere.get(String(p.id)); return !had || !same(toSynced(had), p); })
    .map((p) => fromSynced(p, photosHere.get(String(p.id))));
  return { put: { boards: putBoards, photos: putPhotos }, gone: { boards: [...boardsHere.keys()].filter((id) => !keep.has(id)), photos: [] } };
}

// True when there's nothing to write.
export const nothingToWrite = (c) => SYNC_STORES.every((s) => !c.put[s].length && !c.gone[s].length);

// True while sync should wait: a sheet or a photo is open, or a box has the cursor.
export function syncBusy(doc) {
  if (doc.querySelector('.sheet-overlay, .viewer')) return true;
  const el = doc.activeElement;
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable === true);
}
