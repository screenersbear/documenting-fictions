// The pictures of his references, in a database of their own ('ref-references'),
// away from the notebook's. There are thousands, and each can be fetched again
// from the sync repository (data/reference-fetch.js), so a backup of Ref
// leaves them out and stays small enough for a phone. One picture each, up to
// 960 px, used both small and big. Kept as plain bytes, like Ref's others (data/db.js).

const DB_NAME = 'ref-references';
const STORE = 'pictures';
let dbPromise = null;

function openDb() {
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => { req.result.onversionchange = () => { req.result.close(); dbPromise = null; }; resolve(req.result); };
    req.onerror = () => { dbPromise = null; reject(req.error); };
  });
  return dbPromise;
}
async function tx(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    let out;
    t.oncomplete = () => resolve(out);
    t.onabort = () => reject(t.error || new Error('Could not save. Your phone may be out of space.'));
    fn(t.objectStore(STORE), (v) => { out = v; });
  });
}

// Keeps pictures: [{ id, bytes (Uint8Array) }].
export const keepPictures = (list) => tx('readwrite', (s) => {
  for (const { id, bytes } of list) s.put({ id: String(id), bytes: bytes.slice().buffer });
});
// The ids whose picture is here.
export const pictureIds = () => tx('readonly', (s, set) => { s.getAllKeys().onsuccess = (e) => set(e.target.result); });
// Map of id -> bytes (ArrayBuffer), for the ones that are here.
export const getPictures = (ids) => tx('readonly', (s, set) => {
  const out = new Map();
  set(out);
  for (const id of ids) s.get(String(id)).onsuccess = (e) => { if (e.target.result) out.set(id, e.target.result.bytes); };
});
export const getPicture = async (id) => (await getPictures([id])).get(id) || null;
export const dropPictures = (ids) => tx('readwrite', (s) => { for (const id of ids) s.delete(String(id)); });
