// Ref's records as they travel between devices (data/sync.js). Starky's
// choice (2026-12-03): the mood boards, with the photos placed on them; never
// the library itself. So a photo travels only while it's on a board, and
// without what's his library's own (its folders and favorite), which each
// device keeps. Its picture travels on its own (shared sync-photos.js). A
// photo is never taken out of a library by sync: taken off every board, it
// just stops travelling. Ideas travel too (10 Dec), with the photos on them,
// the same way. Plain functions, unit tested.

import { ideaPhotoIds } from './ideas.js';

// His reference library (23 Dec 2026) travels whole, on its own
// (data/reference-shape.js): its photos and tags carry from: 'references'.
export const FROM = 'references';
export const isReference = (rec) => !!rec && typeof rec === 'object' && rec.from === FROM;

export const SYNC_STORES = ['boards', 'photos', 'ideas'];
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

// The ids of the photos that travel: on a board or on an idea.
export function travellingPhotoIds(boards, ideas) {
  const ids = boardPhotoIds(boards);
  for (const id of ideaPhotoIds(ideas)) ids.add(id);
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

// What travels from here: { boards, photos, ideas } with only the photos on boards or ideas
// (references travel their own way).
export function syncLists(lists) {
  const boards = Array.isArray(lists.boards) ? lists.boards : [];
  const ideas = Array.isArray(lists.ideas) ? lists.ideas : [];
  const on = travellingPhotoIds(boards, ideas);
  const photos = (Array.isArray(lists.photos) ? lists.photos : []).filter((p) => on.has(String(p.id)) && !isReference(p)).map(toSynced);
  return { boards, photos, ideas };
}

// True while Ref has no boards or ideas yet: a new device joining takes the synced copy as it is.
export const syncFresh = (lists) => !(lists.boards || []).length && !(lists.ideas || []).length;

// Records kept whole (boards, ideas): what to put and which ids go.
function whole(here, there, same) {
  const had = new Map((here || []).map((r) => [String(r.id), r]));
  const list = Array.isArray(there) ? there : [];
  const keep = new Set(list.map((r) => String(r.id)));
  return { put: list.filter((r) => !had.has(String(r.id)) || !same(had.get(String(r.id)), r)), gone: [...had.keys()].filter((id) => !keep.has(id)) };
}

// What to write so this device holds `data`: { put: { boards, photos, ideas },
// gone: { boards: [ids], photos: [], ideas: [ids] } }. Photos are only added or updated.
// lists: what's here now. same(a, b): equal data.
export function syncChanges(lists, data, same) {
  const photosHere = new Map((lists.photos || []).map((p) => [String(p.id), p]));
  const boards = whole(lists.boards, data.boards, same);
  const ideas = whole(lists.ideas, data.ideas, same);
  const putPhotos = (Array.isArray(data.photos) ? data.photos : [])
    .filter((p) => { const had = photosHere.get(String(p.id)); return !had || !same(toSynced(had), p); })
    .map((p) => fromSynced(p, photosHere.get(String(p.id))));
  return { put: { boards: boards.put, photos: putPhotos, ideas: ideas.put }, gone: { boards: boards.gone, photos: [], ideas: ideas.gone } };
}

// True when there's nothing to write.
export const nothingToWrite = (c) => SYNC_STORES.every((s) => !c.put[s].length && !c.gone[s].length);

// True while what comes in should wait: a sheet or a photo is open, or a box
// has the cursor. (What's changed here goes out all the same.)
export function syncBusy(doc) {
  if (doc.querySelector('.sheet-overlay, .viewer')) return true;
  const el = doc.activeElement;
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable === true);
}
// Runs once nothing's open over the page: now, or looked at again each second.
export function whenFree(run, doc, wait = setTimeout) {
  if (syncBusy(doc)) wait(() => whenFree(run, doc, wait), 1000);
  else run();
}
