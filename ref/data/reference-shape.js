// His reference library in Ref, as it travels between devices (data/sync.js).
// The references (asked for 23 Dec 2026) come from his desktop app "ref, do
// something" with their tags, and unlike the rest of Ref's library they sync
// whole: every reference, its favorite, and the tags that came with it, in a
// file of their own (ref/library.json), so a board's save never rewrites
// thousands of records. A reference and a tag that came with them carry
// from: 'references'. Tags he made in Ref himself stay on their device, as
// before (data/sync-shape.js). Plain functions, unit tested.

import { travellingPhotoIds, isReference } from './sync-shape.js';

export const REFERENCE_STORES = ['folders', 'photos'];

const list = (v) => (Array.isArray(v) ? v : []);
const byId = (recs) => new Map(recs.map((r) => [String(r.id), r]));
const idsOf = (p) => list(p && p.folderIds);

// What travels: the references and the tags that came with them. A tag of his
// own on a reference is left off, since that tag isn't on the other device.
export function referenceLists(lists) {
  const folders = list(lists && lists.folders).filter(isReference);
  const known = byId(folders);
  const photos = list(lists && lists.photos).filter(isReference).map((p) => {
    const { thumb, ...rest } = p;
    return { ...rest, folderIds: idsOf(p).filter((id) => known.has(String(id))) };
  });
  return { folders, photos };
}

// True while this device has no references: it takes the synced copy as it is.
export const referencesFresh = (lists) => !list(lists && lists.photos).some(isReference);

// What to write so this device holds `data`: { put, gone }, each { folders, photos }.
// His own tags on a reference stay on it. A reference deleted on another
// device goes here too, unless one of this device's boards or ideas uses it.
// A tag deleted there that this device's own photos are still in stays, as a
// tag of its own, so none of them loses its place.
// lists: { folders, photos, boards, ideas } here now. same(a, b): equal data.
export function referenceChanges(lists, data, same) {
  const here = referenceLists(lists);
  const theirs = { folders: list(data && data.folders).filter(isReference), photos: list(data && data.photos).filter(isReference) };
  const ownTags = new Set(list(lists.folders).filter((f) => !isReference(f)).map((f) => String(f.id)));
  const photosHere = byId(list(lists.photos));
  const used = travellingPhotoIds(lists.boards, lists.ideas);
  const changed = (store) => {
    const had = byId(here[store]);
    return theirs[store].filter((r) => !had.has(String(r.id)) || !same(had.get(String(r.id)), r));
  };
  const left = (store) => {
    const keep = byId(theirs[store]);
    return here[store].map((r) => String(r.id)).filter((id) => !keep.has(id));
  };
  const photos = changed('photos').map((p) => {
    const had = photosHere.get(String(p.id));
    return { ...p, folderIds: [...idsOf(p), ...idsOf(had).filter((id) => ownTags.has(String(id)))] };
  });
  const filed = new Set(list(lists.photos).filter((p) => !isReference(p)).flatMap((p) => idsOf(p).map(String)));
  const leaving = left('folders');
  const staying = here.folders.filter((f) => leaving.includes(String(f.id)) && filed.has(String(f.id))).map(({ from, ...f }) => f);
  return {
    put: { folders: [...changed('folders'), ...staying], photos },
    gone: { folders: leaving.filter((id) => !filed.has(id)), photos: left('photos').filter((id) => !used.has(id)) },
  };
}

// True when there's nothing to write.
export const noReferenceChanges = (c) => REFERENCE_STORES.every((s) => !c.put[s].length && !c.gone[s].length);

// Whether to look at the references this turn: after something was saved here,
// or when the last look was a minute ago. There can be thousands, and a turn
// runs every few seconds.
export const LOOK_EVERY = 60 * 1000;
export const referencesDue = (saved, lastLook, now) => !!saved || !lastLook || now - lastLook >= LOOK_EVERY;

// The references as they are now, in one short-lived text: the same text means
// nothing in them changed, so the slow look (field by field) can be skipped.
export function referenceMark(lists) {
  const { folders, photos } = referenceLists(lists);
  const one = (r) => [r.id, r.name, r.updatedAt, r.favorite ? 1 : 0, ...idsOf(r)].join('|');
  return [...folders, ...photos].map(one).join('\n');
}
