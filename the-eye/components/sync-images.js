// The Eye's photos as sync carries them (data/sync-images.js), and back.
// Starky's choice (2026-12-04): every photo goes, the covers, the talent
// photos, the mood boards, the finals and the Reflections pictures. Each row
// of photos (one key in the photo database) travels as a record of small
// items, { h, t, caption, ... }: h names the picture by what's in it, so the
// same picture is the same file on every device, sent once as
// the-eye/photos/<h>.jpg (shared/data/sync-photos.js). Plain data in, plain
// data out, so it's unit tested (tests/unit/the-eye/sync-images.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSyncImages = function addSyncImages(ed) {
  Object.assign(ed, { syncableKey, hashText, splitDataUrl, dataUrlOf, itemsOf, rowImages, picIds, picPlaces, imageRecords, imageChanges, onePhotoKey, joinItems });

  // A row that travels: The Eye's own keys, not its private ones ('__update_reload__').
  function syncableKey(key) {
    return typeof key === 'string' && key !== '' && !key.startsWith('__');
  }

  // A row that only ever holds one photo: a cover, a talent's, a sticker. The
  // newest one takes its place; the others (mood boards, finals, Reflections
  // pictures) can have photos added on two devices at once.
  function onePhotoKey(key) {
    return /__(cover|sticker|talent_.*)$/.test(String(key));
  }

  // A row changed on two devices, put together photo by photo against the
  // row both had: what's gone on either side goes, what's new on either stays
  // (22 Dec: finals added on the phone while the Mac's were still coming in).
  // The other device's order, then the new ones from here. A photo both kept
  // has the caption that was changed, the other device's if both did.
  function joinItems(base, mine, theirs, same) {
    const named = (items) => {
      const seen = {};
      return new Map((Array.isArray(items) ? items : []).map(item => {
        const h = item && typeof item.h === 'string' ? item.h : JSON.stringify(item);
        seen[h] = (seen[h] || 0) + 1;
        return [`${h}#${seen[h]}`, item];
      }));
    };
    const [b, m, t] = [named(base), named(mine), named(theirs)];
    const out = [];
    for (const [k, item] of t) {
      if (!m.has(k)) { if (!b.has(k)) out.push(item); } else out.push(b.has(k) && same(b.get(k), item) ? m.get(k) : item);
    }
    for (const [k, item] of m) if (!t.has(k) && !b.has(k)) out.push(item);
    return out;
  }

  // A short name for a long text: two 32-bit hashes (cyrb53) and the length.
  // The same text gives the same name on every device.
  function hashText(text) {
    const s = String(text);
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
    return `${hex(h2)}${hex(h1)}${s.length.toString(36)}`;
  }

  // A picture kept as text ("data:image/jpeg;base64,...") as its type and
  // its bytes in base64; null for anything else.
  function splitDataUrl(src) {
    const m = typeof src === 'string' ? /^data:([^;,]+)[^,]*;base64,(.+)$/.exec(src) : null;
    return m ? { type: m[1], b64: m[2] } : null;
  }

  // And back.
  function dataUrlOf(type, b64) {
    return `data:${type || 'image/jpeg'};base64,${b64}`;
  }

  // A row of photos ([{ src, caption }]) as it travels: each picture as its
  // name (h) and type (t), with everything else the photo has (its caption).
  function itemsOf(images) {
    return (Array.isArray(images) ? images : []).filter(img => img && typeof img === 'object').map(img => {
      const pic = splitDataUrl(img.src);
      if (!pic) return { ...img };
      const { src, ...rest } = img;
      return { ...rest, h: hashText(pic.b64), t: pic.type };
    });
  }

  // A row back from its items. b64Of(h): the picture's bytes in base64, if
  // this device has it. null until every picture in the row is here.
  function rowImages(items, b64Of) {
    const out = [];
    for (const item of Array.isArray(items) ? items : []) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.h !== 'string') { out.push({ ...item }); continue; }
      const b64 = b64Of(item.h);
      if (!b64) return null;
      const { h, t, ...rest } = item;
      out.push({ ...rest, src: dataUrlOf(t, b64) });
    }
    return out;
  }

  // The names of the pictures in some records, once each.
  function picIds(records) {
    const ids = new Set();
    for (const r of Array.isArray(records) ? records : []) {
      for (const item of (r && Array.isArray(r.items)) ? r.items : []) if (item && typeof item.h === 'string') ids.add(item.h);
    }
    return [...ids];
  }

  // Where each picture is on this device: Map of h -> [key, place in the row].
  function picPlaces(index) {
    const out = new Map();
    for (const [key, items] of Object.entries(index || {})) {
      (Array.isArray(items) ? items : []).forEach((item, i) => {
        if (item && typeof item.h === 'string' && !out.has(item.h)) out.set(item.h, [key, i]);
      });
    }
    return out;
  }

  // The records sync carries, from this device's rows ({ key: items }) with
  // the rows still waiting for pictures over them, in key order.
  function imageRecords(index, waiting) {
    const all = { ...(index || {}), ...(waiting || {}) };
    return Object.keys(all).sort().map(id => ({ id, items: all[id] }));
  }

  // What to write so this device holds `records`: { put: [records new or
  // changed], gone: [keys not there any more] }. same(a, b): equal data.
  function imageChanges(index, records, same) {
    const here = index || {};
    const list = (Array.isArray(records) ? records : []).filter(r => r && syncableKey(r.id));
    const keep = new Set(list.map(r => r.id));
    return {
      put: list.filter(r => !Object.prototype.hasOwnProperty.call(here, r.id) || !same(here[r.id], r.items)),
      gone: Object.keys(here).filter(k => !keep.has(k)),
    };
  }
};
