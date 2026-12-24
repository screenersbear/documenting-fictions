// The references' pictures as they come to a device: in packs of about 3 MB
// (some 20 pictures each), so thousands arrive in a few hundred requests and
// stay well inside GitHub's hourly limit. A reference's record says which
// pack holds it: pack: '<tag>/<number>'. The packs are files in the private
// sync repository under a git tag of their own (ref-library-1), so copies of
// its main branch never carry them. A pack: the length of its list (4 bytes,
// little-endian), the list ([{ id, size }] as JSON), then the pictures in that
// order. Plain functions, unit tested; data/reference-fetch.js fetches them.

// A reference's id starts with this, so the notebook's own photos can be read
// without them (data/db.js); in a pack the picture goes by the rest of it.
export const REF_ID = 'refpic-';
export const isReferenceId = (id) => typeof id === 'string' && id.startsWith(REF_ID);

const NAME = /^([\w.-]+)\/(\d+)$/;

// Where a pack is, for GitHub's contents API; '' when that isn't a pack.
export function packPath(pack) {
  const m = NAME.exec(typeof pack === 'string' ? pack : '');
  return m ? `packs/${m[2]}.bin?ref=${m[1]}` : '';
}

// The packs still to fetch, at most `most`, in order. photos: the references;
// here: ids whose picture is on this device; resting: packs not to ask for now.
export function packsWanted(photos, here, resting = [], most = Infinity) {
  const has = new Set([...(here || [])].map(String));
  const rest = new Set(resting);
  const want = new Set();
  for (const p of Array.isArray(photos) ? photos : []) {
    if (p && packPath(p.pack) && !rest.has(p.pack) && !has.has(String(p.id))) want.add(p.pack);
  }
  return [...want].sort().slice(0, most);
}

// The pictures in a pack: [{ id: the reference's, bytes }]. One that's cut short or isn't a
// pack throws, so nothing half-read is kept.
export function splitPack(bytes) {
  const bad = () => new Error("That pack of references can't be read.");
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) throw bad();
  const listSize = new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true);
  let list;
  try { list = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + listSize))); } catch { throw bad(); }
  if (!Array.isArray(list)) throw bad();
  let at = 4 + listSize;
  const out = list.map((one) => {
    if (!one || !one.id || !(one.size > 0) || at + one.size > bytes.length) throw bad();
    const picture = bytes.slice(at, at + one.size);
    at += one.size;
    return { id: `${REF_ID}${one.id}`, bytes: picture };
  });
  return out;
}

// Pictures kept here whose reference is gone. ids: the references'.
export function strays(ids, here) {
  const known = new Set(ids || []);
  return [...(here || [])].filter((id) => !known.has(id));
}
