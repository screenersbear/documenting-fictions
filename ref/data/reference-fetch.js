// Fetches the references' pictures, a few packs a turn (data/reference-packs.js
// says what a pack is), and keeps them (data/reference-pictures.js). Part of
// each turn of Ref's sync (data/sync.js).
import * as db from './db.js';
import { isReference } from './sync-shape.js';
import { packPath, packsWanted, splitPack, strays } from './reference-packs.js';
import { keepPictures, pictureIds, dropPictures } from './reference-pictures.js';

const A_TURN = 3; // packs fetched side by side in a turn
const REST = 5 * 60 * 1000; // a pack GitHub hasn't got, or that can't be read, is asked for again after this
const resting = new Map(); // pack -> when it can be asked for again
let pausedUntil = 0; // GitHub asked to slow down
let tidied = false; // pictures of references deleted since last time are cleared once a visit

// { got: pictures kept, more: packs left to fetch now }.
export async function fetchReferences(now = Date.now) {
  if (now() < pausedUntil) return { got: 0, more: false };
  const S = window.DFSyncParts;
  const cfg = await S.syncKey();
  if (!cfg) return { got: 0, more: false };
  const ids = await db.referenceIds();
  const here = await pictureIds();
  if (!tidied && ids.length) { tidied = true; const old = strays(ids, here); if (old.length) await dropPictures(old); }
  const has = new Set(here);
  if (ids.every((id) => has.has(id))) return { got: 0, more: false }; // all here, as nearly always
  const photos = (await db.listPhotos()).filter(isReference);
  const asleep = [...resting].filter(([, until]) => now() < until).map(([pack]) => pack);
  const all = packsWanted(photos, here, asleep);
  const packs = all.slice(0, A_TURN);
  const answers = await Promise.allSettled(packs.map((pack) => S.getBytes(cfg, packPath(pack))));
  let got = 0;
  let stop = null;
  for (const [i, a] of answers.entries()) {
    if (a.status === 'rejected') { stop = a.reason; continue; }
    let pictures = null;
    try { pictures = a.value && splitPack(a.value); } catch (e) { console.error(e); }
    if (!pictures) { resting.set(packs[i], now() + REST); continue; }
    await keepPictures(pictures);
    if (!photos.some((x) => x.pack === packs[i] && pictures.some((p) => p.id === x.id && !has.has(p.id)))) resting.set(packs[i], now() + REST);
    got += pictures.length;
  }
  if (got) window.dispatchEvent(new CustomEvent('ref-pictures'));
  if (stop) {
    if (!(stop.wait > 0)) throw stop;
    pausedUntil = now() + stop.wait;
    return { got, more: false };
  }
  return { got, more: got > 0 && all.length > packs.length };
}
