// The Eye's photos, kept the same on every device (the phone, the Mac). The
// rows of photos (a list of small records, components/sync-images.js) go to
// the-eye/photos.json in the private sync repository, a file of their own so
// an older copy of The Eye that doesn't know about photos never writes over
// it; each picture goes once, as the-eye/photos/<name>.jpg
// (shared/data/sync-photos.js). A row from another device is written here
// once all its pictures have come; until then it waits, and still counts as
// here when this device sends its copy. data/sync.js runs it, after the words.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addPhotoSync = function addPhotoSync(ed) {
  Object.assign(ed, { noteImageSync, photoTurn });
  const P = () => window.DFSyncParts;
  const DIRTY = 'the-eye-sync-photos-dirty'; // rows written since they were last read for sync
  const INDEX = 'eye-images'; // this device's rows as they travel: { key: items }
  const WAITING = 'eye-images-waiting'; // rows from other devices waiting for pictures
  const PICS = 'eye-images-pics'; // pictures come for those rows: { h: base64 }
  let index = {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  let checkedKeys = false; // the database's keys are looked over once a visit

  function loadDirty() {
    try { const d = JSON.parse(localStorage.getItem(DIRTY)); if (d && d.keys) return d; } catch (e) { /* none */ }
    return { all: false, keys: {} };
  }
  function saveDirty(d) {
    try { localStorage.setItem(DIRTY, JSON.stringify(d)); } catch (e) { /* the key check on the next visit finds it */ }
  }

  // Called for every write to the photo database (data/image-store.js);
  // null: everything changed. Each note is its own, so a turn takes off only
  // the ones it read: a photo added while it was reading keeps its note
  // (24 Dec: it was missed, then lost).
  let notes = 0;
  function noteImageSync(key) {
    const d = loadDirty();
    notes += 1;
    const note = `${Date.now()}-${notes}`;
    if (key === null) d.all = note;
    else if (ed.syncableKey(key)) d.keys[key] = note;
    else return;
    saveDirty(d);
  }

  const allKeys = () => ed.idbTransaction('readonly', store => {
    const r = store.getAllKeys();
    return () => r.result || [];
  });

  // This device's rows as they travel, brought up to date with what was
  // written since the last turn.
  async function freshIndex() {
    const kept = await P().getMeta(INDEX, null);
    const d = loadDirty();
    index = kept || {};
    const todo = new Set(Object.keys(d.keys));
    if (!kept || d.all || !checkedKeys) {
      const keys = (await allKeys()).filter(ed.syncableKey);
      const have = new Set(keys);
      for (const k of Object.keys(index)) if (!have.has(k)) delete index[k];
      for (const k of keys) if (!kept || d.all || !has(index, k)) todo.add(k);
      checkedKeys = true;
    }
    const waiting = (await P().getMeta(WAITING, {})) || {};
    let joined = false;
    for (const k of todo) {
      const items = ed.itemsOf(await ed.idbGetImages(k));
      // Changed here while the other device's copy of the row still waits for
      // its pictures: put together, or writing that copy would drop what was
      // just added here (22 Dec).
      if (has(waiting, k) && !P().same(items, index[k] || [])) {
        waiting[k] = ed.onePhotoKey(k) ? items : ed.joinItems(index[k], items, waiting[k], P().same);
        if (!waiting[k].length) delete waiting[k];
        joined = true;
      }
      if (items.length) index[k] = items;
      else delete index[k];
    }
    if (joined) await P().setMeta(WAITING, waiting);
    await P().setMeta(INDEX, index);
    const after = loadDirty();
    for (const k of todo) if (after.keys[k] === d.keys[k]) delete after.keys[k];
    if (after.all === d.all) after.all = false;
    saveDirty(after);
  }

  // Whether a row was written here since this turn read it: the next turn
  // reads it again before anything is written over it.
  const changedSince = (key) => { const d = loadDirty(); return d.all || has(d.keys, key); };

  // Rows waiting for pictures, written as soon as their pictures are all
  // here (and nothing open on screen is in the way: then they wait, held).
  // The keys written (to draw again).
  let held = true; // some may have been left waiting when the app last closed
  async function writeWaiting(waiting, pics) {
    held = ed.photosHoldOff(document);
    if (held) {
      await P().setMeta(WAITING, waiting);
      return [];
    }
    const places = ed.picPlaces(index);
    const rows = new Map();
    const b64 = {};
    for (const h of ed.picIds(ed.imageRecords({}, waiting))) {
      if (pics[h]) { b64[h] = pics[h]; continue; }
      const at = places.get(h);
      if (!at) continue;
      if (!rows.has(at[0])) rows.set(at[0], await ed.idbGetImages(at[0]));
      const pic = ed.splitDataUrl((rows.get(at[0])[at[1]] || {}).src);
      if (pic) b64[h] = pic.b64;
    }
    const wrote = [];
    for (const [key, items] of Object.entries(waiting)) {
      const images = ed.rowImages(items, h => b64[h]);
      if (!images) continue;
      if (changedSince(key) || ed.photosHoldOff(document)) { held = true; continue; }
      await ed.idbSetImages(key, images);
      index[key] = items;
      delete waiting[key];
      wrote.push(key);
    }
    const need = new Set(ed.picIds(ed.imageRecords({}, waiting)));
    for (const h of Object.keys(pics)) if (!need.has(h)) delete pics[h];
    await P().setMeta(WAITING, waiting);
    await P().setMeta(PICS, pics);
    await P().setMeta(INDEX, index);
    return wrote;
  }

  let changed = []; // keys written or taken away this turn

  const source = {
    app: 'the-eye-photos',
    file: 'the-eye/photos.json',
    stores: ['images'],
    read: async () => ({ images: ed.imageRecords(index, await P().getMeta(WAITING, {})) }),
    fresh: () => !Object.keys(index).length,
    // A row changed on both devices: photo by photo (a cover or a talent's
    // photo is one photo, so the newest takes its place). Joining too, after
    // a restore: the photos put back stay beside the synced ones (24 Dec).
    joinFirst: true,
    join: (store, key, field, b, mine, theirs) => (field === 'items' && !ed.onePhotoKey(key) ? ed.joinItems(b, mine, theirs, P().same) : undefined),
    apply: async (data) => {
      const waiting = (await P().getMeta(WAITING, {})) || {};
      const c = ed.imageChanges({ ...index, ...waiting }, data.images, P().same);
      if ([...c.gone, ...c.put.map(r => r.id)].some(changedSince) || (c.gone.length && ed.photosHoldOff(document))) {
        throw new (P().SyncError)('Waiting for you to finish. It syncs again in a few seconds.', 'busy');
      }
      for (const key of c.gone) {
        delete waiting[key];
        if (has(index, key)) { await ed.idbDeleteImages(key); delete index[key]; changed.push(key); }
      }
      for (const r of c.put) waiting[r.id] = r.items;
      changed.push(...(await writeWaiting(waiting, (await P().getMeta(PICS, {})) || {})));
    },
  };

  const pics = {
    app: 'the-eye',
    folder: 'the-eye/photos',
    listed: async () => ed.picIds(ed.imageRecords(index, await P().getMeta(WAITING, {}))),
    // A picture come for a waiting row counts as here, so it isn't fetched again.
    here: async () => [...ed.picIds(ed.imageRecords(index, {})), ...Object.keys((await P().getMeta(PICS, {})) || {})],
    read: async (h) => {
      const at = ed.picPlaces(index).get(h);
      if (!at) return null;
      const pic = ed.splitDataUrl(((await ed.idbGetImages(at[0]))[at[1]] || {}).src);
      return pic ? P().base64ToBytes(pic.b64) : null;
    },
    keep: async (h, bytes) => {
      const kept = (await P().getMeta(PICS, {})) || {};
      kept[h] = P().bytesToBase64(bytes);
      await P().setMeta(PICS, kept);
    },
  };

  // The covers and talent photos the shoots hold, read again for the rows
  // that changed, and every tab drawn again.
  function drawChanged(keys) {
    const gone = new Set(keys);
    (ed.state.shoots || []).forEach(s => {
      if (gone.has(ed.projectPhotoKey(s.id))) s.projectPhoto = '';
      (s.talents || []).forEach(t => { if (t.id && gone.has(ed.talentPhotoKey(s.id, t.id))) t.photo = ''; });
    });
    ed.renderAll();
    ed.refreshOpenPhotos(keys).catch(() => {});
    ed.hydratePhotos().then(filled => { if (filled) ed.renderAll(); }).catch(() => {});
  }

  // One turn for the photos: the rows, then pictures each way. True when
  // anything came in; ed.photosLeft says whether some are still to move.
  async function photoTurn() {
    changed = [];
    await freshIndex();
    ed.photosLeft = false;
    const r = await window.DFSync.syncNow(source);
    if (r.off) return false;
    const moved = await window.DFSync.movePhotos(pics);
    ed.photosLeft = !!moved.more; // pictures still to move: data/sync.js runs again at once
    if (moved.got || held) changed.push(...(await writeWaiting((await P().getMeta(WAITING, {})) || {}, (await P().getMeta(PICS, {})) || {})));
    if (changed.length) drawChanged(changed);
    return changed.length > 0;
  }
};
