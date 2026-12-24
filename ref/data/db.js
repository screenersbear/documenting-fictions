// Storage. The only file that knows about IndexedDB.
//
//   photos   one small record per photo: details, folderIds, favorite, tags
//   thumbs   the small picture for each photo
//   files    the big picture for each photo
//
// Pictures live apart from the records and are stored as plain bytes, never
// Blobs. Safari keeps stored Blobs as files on disk: saving a record again
// (filing it, favoriting it) replaced that file, which broke the thumbnail on
// screen and could make the next save fail.
//   folders  your folders. Incoming isn't stored: it's photos in no folder
//   boards   mood boards and their pages
//   stickers the stickers on the notebook's cover
//   ideas    shots to try, with their photos (data/ideas.js; 10 Dec)
//   meta     small settings
import { uuid, nowISO } from '../components/util.js';
import { getPicture, getPictures } from './reference-pictures.js';
import { REF_ID } from './reference-packs.js';
import { joinedIds } from './same-tags.js';
import { isReference } from './sync-shape.js';

const DB_NAME = 'ref-notebook';
const STORES = ['photos', 'thumbs', 'files', 'folders', 'boards', 'stickers', 'meta', 'ideas'];
const KEY = { meta: 'key' };

let dbPromise = null;
function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 4);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: KEY[s] || 'id' });
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => req.result.close();
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

// Anything that hears of a save (sync, data/sync.js, sends it on). Writes made
// by sync itself are quiet, so taking changes in doesn't send them back.
const savedWatchers = [];
export const onSaved = (fn) => { savedWatchers.push(fn); };
let quiet = false;

async function tx(stores, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode);
    let out;
    t.oncomplete = () => { resolve(out); if (mode === 'readwrite' && !quiet) savedWatchers.forEach((fn) => fn()); };
    // A failed write aborts the transaction, which then carries that write's error.
    t.onabort = () => reject(t.error || new Error('Could not save. Your phone may be out of space.'));
    Promise.resolve(fn(t, (v) => { out = v; })).catch(reject);
  });
}
const all = (store) => tx([store], 'readonly', (t, set) => { t.objectStore(store).getAll().onsuccess = (e) => set(e.target.result); });
const one = (store, id) => tx([store], 'readonly', (t, set) => { t.objectStore(store).get(id).onsuccess = (e) => set(e.target.result); });
const stamp = (r) => ({ ...r, id: r.id || uuid(), createdAt: r.createdAt || nowISO(), updatedAt: nowISO() });

export const listPhotos = () => all('photos');
// The photos without his references (there are thousands, and sync reads this
// every few seconds), and the ids of the references alone.
export async function listOwnPhotos() {
  const parts = await tx(['photos'], 'readonly', (t, set) => {
    const out = [];
    set(out);
    [IDBKeyRange.upperBound(REF_ID, true), IDBKeyRange.lowerBound(`${REF_ID}\uffff`)].forEach((range, i) => { t.objectStore('photos').getAll(range).onsuccess = (e) => { out[i] = e.target.result; }; });
  });
  return parts.flat();
}
export const referenceIds = () => tx(['photos'], 'readonly', (t, set) => {
  t.objectStore('photos').getAllKeys(IDBKeyRange.bound(REF_ID, `${REF_ID}\uffff`)).onsuccess = (e) => set(e.target.result);
});
export const listFolders = () => all('folders');
export const listBoards = async () => (await all('boards')).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export const getBoard = (id) => one('boards', id);
// Always a fresh Blob in memory, whichever way the picture was stored.
export async function getFile(id) {
  const full = (await one('files', id))?.full || await getPicture(id); // a reference's is kept apart
  if (!full) return null;
  return new Blob([full instanceof Blob ? await full.arrayBuffer() : full], { type: 'image/jpeg' });
}
export const getThumb = async (id) => (await getThumbs([id])).get(id);
export async function getThumbs(ids) {
  const got = await tx(['thumbs'], 'readonly', (t, set) => {
    const out = new Map();
    set(out);
    ids.forEach((id) => { t.objectStore('thumbs').get(id).onsuccess = (e) => { if (e.target.result) out.set(id, e.target.result.bytes); }; });
  });
  const rest = ids.filter((id) => !got.has(id));
  if (rest.length) for (const [id, bytes] of await getPictures(rest)) got.set(id, bytes);
  return got;
}
// Photos saved by the first version kept their thumb on the record.
export function moveThumbOff(p, bytes) {
  const { thumb, ...rest } = p;
  return tx(['photos', 'thumbs'], 'readwrite', (t) => {
    t.objectStore('thumbs').put({ id: p.id, bytes });
    t.objectStore('photos').put(rest);
  }).then(() => rest);
}

export async function addPhoto(rec, full, thumb) {
  const r = stamp(rec);
  await tx(['photos', 'thumbs', 'files'], 'readwrite', (t) => {
    t.objectStore('photos').put(r);
    t.objectStore('thumbs').put({ id: r.id, bytes: thumb });
    t.objectStore('files').put({ id: r.id, full });
  });
  return r;
}
// Changes a few fields on one photo, whatever else has changed on it since.
export function patchPhoto(id, fields) {
  return tx(['photos'], 'readwrite', (t) => {
    const s = t.objectStore('photos');
    s.get(id).onsuccess = (e) => { if (e.target.result) s.put({ ...e.target.result, ...fields }); };
  });
}
export function savePhotos(list) {
  const out = list.map(stamp);
  return tx(['photos'], 'readwrite', (t, set) => { out.forEach((p) => t.objectStore('photos').put(p)); set(out); });
}
// Everything needed to put deleted photos back.
export async function keepForUndo(ids) {
  const [photos, boards] = await Promise.all([all('photos'), all('boards')]);
  const want = new Set(ids);
  const items = [];
  for (const p of photos.filter((x) => want.has(x.id))) {
    const f = (await one('files', p.id))?.full;
    items.push({ p, thumb: await getThumb(p.id), full: f instanceof Blob ? await f.arrayBuffer() : f });
  }
  return { items, boards: boards.filter((b) => b.pages.some((pg) => pg.images.some((im) => im && want.has(im.id)))) };
}
export function putBack({ items, boards }) {
  return tx(['photos', 'thumbs', 'files', 'boards'], 'readwrite', (t) => {
    for (const { p, thumb, full } of items) {
      t.objectStore('photos').put(p);
      if (thumb) t.objectStore('thumbs').put({ id: p.id, bytes: thumb });
      if (full) t.objectStore('files').put({ id: p.id, full });
    }
    for (const b of boards) t.objectStore('boards').put(b);
  });
}
// Also takes the photos off any board pages they're on.
export async function deletePhotos(ids) {
  const gone = new Set(ids);
  const boards = await all('boards');
  await tx(['photos', 'thumbs', 'files', 'boards'], 'readwrite', (t) => {
    for (const id of ids) { t.objectStore('photos').delete(id); t.objectStore('thumbs').delete(id); t.objectStore('files').delete(id); }
    for (const b of boards) {
      let changed = false;
      for (const p of b.pages) p.images = p.images.map((im) => { if (im && gone.has(im.id)) { changed = true; return null; } return im; });
      if (changed) t.objectStore('boards').put(stamp(b));
    }
  });
}
export function saveFolder(f) {
  const r = stamp(f);
  return tx(['folders'], 'readwrite', (t, set) => { t.objectStore('folders').put(r); set(r); });
}
// The folder goes; its photos stay (any left in no folder return to Incoming).
export async function deleteFolder(id) {
  const photos = (await all('photos')).filter((p) => p.folderIds.includes(id));
  await tx(['folders', 'photos'], 'readwrite', (t) => {
    t.objectStore('folders').delete(id);
    for (const p of photos) t.objectStore('photos').put(stamp({ ...p, folderIds: p.folderIds.filter((x) => x !== id) }));
  });
}
// Tags that become another one (Map of id -> the other's, data/same-tags.js):
// their photos go into it, and they go. Only a reference counts as changed,
// since only its tags are on the other devices too.
export async function joinTags(joins) {
  const photos = (await all('photos')).filter((p) => p.folderIds.some((id) => joins.has(id)));
  await tx(['folders', 'photos'], 'readwrite', (t) => {
    for (const p of photos) {
      const joined = { ...p, folderIds: joinedIds(p.folderIds, joins) };
      t.objectStore('photos').put(isReference(p) ? stamp(joined) : joined);
    }
    for (const id of joins.keys()) t.objectStore('folders').delete(id);
  });
}
// Anything that hears of a board saved or deleted (the one list of people,
// data/people-out.js).
const boardWatchers = [];
export const onBoardsChange = (fn) => { boardWatchers.push(fn); };
const boardsChanged = (v) => { boardWatchers.forEach((fn) => fn()); return v; };
export function saveBoard(b) {
  const r = stamp(b);
  return tx(['boards'], 'readwrite', (t, set) => { t.objectStore('boards').put(r); set(r); }).then(boardsChanged);
}
// A board saved as it is, its day left alone: a note kept on it (a board
// waiting on someone, data/board-for.js), not a change made to it.
export function keepBoard(b) {
  return tx(['boards'], 'readwrite', (t, set) => { t.objectStore('boards').put(b); set(b); });
}
// Puts a deleted folder back and its photos in it.
export function restoreFolder(f, photoIds) {
  return tx(['folders', 'photos'], 'readwrite', (t) => {
    t.objectStore('folders').put(f);
    const s = t.objectStore('photos');
    photoIds.forEach((id) => { s.get(id).onsuccess = (e) => { const p = e.target.result; if (p && !p.folderIds.includes(f.id)) s.put({ ...p, folderIds: [...p.folderIds, f.id] }); }; });
  });
}
export const listStickers = () => all('stickers');
export function saveSticker(s) {
  const r = stamp(s);
  return tx(['stickers'], 'readwrite', (t, set) => { t.objectStore('stickers').put(r); set(r); });
}
export const deleteSticker = (id) => tx(['stickers'], 'readwrite', (t) => { t.objectStore('stickers').delete(id); });
// Ideas. Deleting one takes the photos brought in for it alone (photo.ideaOnly)
// with it; photos in the library stay (Starky, 10 Dec).
export const listIdeas = () => all('ideas');
export const getIdea = (id) => one('ideas', id);
export function saveIdea(i) {
  const r = stamp(i);
  return tx(['ideas'], 'readwrite', (t, set) => { t.objectStore('ideas').put(r); set(r); });
}
export async function deleteIdea(id) {
  const own = (await all('photos')).filter((p) => p.ideaOnly === id).map((p) => p.id);
  await tx(['ideas', 'photos', 'thumbs', 'files'], 'readwrite', (t) => {
    t.objectStore('ideas').delete(id);
    for (const pid of own) { t.objectStore('photos').delete(pid); t.objectStore('thumbs').delete(pid); t.objectStore('files').delete(pid); }
  });
}
export const deleteBoard = (id) => tx(['boards'], 'readwrite', (t) => { t.objectStore('boards').delete(id); }).then(boardsChanged);

// For sync (data/sync.js): every record in the stores that travel, which
// photos have their big picture here, a photo's big picture as bytes, one
// fetched from another device kept with its small picture, and the changes
// from the other side written in one go (a photo that went takes its pictures).
export async function listForSync(stores) {
  const out = {};
  for (const s of stores) out[s] = await all(s);
  return out;
}
export const fileIds = () => tx(['files'], 'readonly', (t, set) => { t.objectStore('files').getAllKeys().onsuccess = (e) => set(e.target.result); });
export async function getFullBytes(id) {
  const full = (await one('files', id))?.full;
  if (!full) return null;
  return new Uint8Array(full instanceof Blob ? await full.arrayBuffer() : full);
}
export async function keepFetched(id, full, thumb) {
  quiet = true;
  try {
    await tx(['files', 'thumbs'], 'readwrite', (t) => {
      t.objectStore('files').put({ id, full });
      if (thumb) t.objectStore('thumbs').put({ id, bytes: thumb });
    });
  } finally { quiet = false; }
}
export async function applySynced({ put, gone }) {
  const stores = Object.keys(put);
  const touched = [...new Set([...stores, 'thumbs', 'files'])];
  quiet = true;
  try {
    await tx(touched, 'readwrite', (t) => {
      for (const s of stores) {
        for (const r of put[s]) t.objectStore(s).put(r);
        for (const id of gone[s]) {
          t.objectStore(s).delete(id);
          if (s === 'photos') { t.objectStore('thumbs').delete(id); t.objectStore('files').delete(id); }
        }
      }
    });
  } finally { quiet = false; }
  if (put.boards && (put.boards.length || gone.boards.length)) boardsChanged();
}
