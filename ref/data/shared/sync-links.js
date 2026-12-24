// Sync between devices: which Ref board is on which shoot in The Eye, with
// its pages as pictures (Starky, 23 Dec: the Mac knew the boards and the
// shoots but not which went together, so a captured shoot's board never
// moved to Past shoots there). Ref and The Eye each run a turn of it, after
// their own words. The words go to links/boards.json; each picture goes
// once, named by what's in it, as links/photos/<name>.jpg (sync-photos.js),
// so a page that didn't change isn't sent again.
// - A board on a shoot is one record on every device, named for the two
//   (board>shoot), whatever each device calls its own link (links.js).
// - Links still waiting for The Eye to make the shoot stay on their device,
//   or each device would make one. So do boards that came in as files.
// - Each link's pictures are noted under 'links-pictures' in df-sync:
//   { [link id]: { at: when drawn, pics: [names, the cover first], here } };
//   here: false while they're still on their way.
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const S = window.DFSyncParts;
  const D = () => window.DFData;
  const KIND = { fromApp: 'ref', toApp: 'the-eye', type: 'moodboard' };
  const NOTES = 'links-pictures';
  const picKey = (name) => `link-picture-${name}`; // one that came, kept until the rest of its board has
  const STAGED = 'links-pictures-came'; // the names of those

  const travels = (l) => !!(l && l.fromId && l.toId && !l.pending && !l.importedAt);
  const pairOf = (l) => `${l.fromId}>${l.toId}`;

  // A short name for a picture's bytes: two 32-bit hashes (cyrb53, as The
  // Eye names its photos) and the length.
  function pictureName(bytes) {
    const b = new Uint8Array(bytes);
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (const c of b) {
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
    return `${hex(h2)}${hex(h1)}${b.length.toString(36)}`;
  }

  // A link as it travels. What was drawn goes as one piece, so the pictures
  // always belong to the day they're said to be from.
  const linkRecord = (l, pics) => ({
    id: pairOf(l), fromId: l.fromId, toId: l.toId, createdAt: l.createdAt, frozenAt: l.frozenAt || null, client: l.client || null,
    drawn: { at: l.drawnAt || null, of: l.drawnOf || null, name: l.name || '', pageCount: l.pageCount || 0, photoCount: l.photoCount || 0, pics },
  });
  // And back, over the link this device has for it, if any.
  const linkFrom = (r, had) => ({
    ...KIND, importedAt: null, pending: false, ...had,
    fromId: r.fromId, toId: r.toId, createdAt: r.createdAt, frozenAt: r.frozenAt, client: r.client,
    name: r.drawn.name, pageCount: r.drawn.pageCount, photoCount: r.drawn.photoCount, drawnAt: r.drawn.at, drawnOf: r.drawn.of,
  });

  const notesNow = () => S.getMeta(NOTES, {});
  // The links that travel, one for each board on a shoot (the oldest).
  async function linksHere() {
    const one = new Map();
    for (const l of (await D().linksWhere(KIND)).filter(travels)) if (!one.has(pairOf(l))) one.set(pairOf(l), l);
    return [...one.values()];
  }
  const inOrder = (p) => (p ? [p.cover, ...(p.pages || [])].filter((x) => x && x.bytes) : []);

  // This device's links as they travel; one drawn since its pictures were
  // last named has them named again.
  async function read() {
    const links = await linksHere();
    const was = await notesNow();
    const notes = {};
    for (const l of links) {
      const n = was[l.id];
      if (n && n.at === l.drawnAt) { notes[l.id] = n; continue; }
      notes[l.id] = { at: l.drawnAt, pics: inOrder(await D().linkPictures(l.id)).map((p) => pictureName(p.bytes)), here: true };
    }
    if (!S.same(notes, was)) await S.setMeta(NOTES, notes);
    return { links: links.map((l) => linkRecord(l, notes[l.id].pics)) };
  }

  async function apply(data) {
    const notes = await notesNow();
    const mine = new Map((await linksHere()).map((l) => [pairOf(l), l]));
    for (const r of data.links) {
      const l = mine.get(r.id);
      mine.delete(r.id);
      const n = l && notes[l.id];
      if (n && S.same(linkRecord(l, n.pics), r)) continue;
      const saved = await D().saveLink(linkFrom(r, l));
      notes[saved.id] = { at: r.drawn.at, pics: r.drawn.pics, here: !!n && n.here && S.same(n.pics, r.drawn.pics) };
    }
    // Taken off its shoot on the other device.
    if (mine.size) await D().dropLinks([...mine.values()].map((l) => l.id));
    for (const l of mine.values()) delete notes[l.id];
    await S.setMeta(NOTES, notes);
  }

  const source = {
    app: 'links', file: 'links/boards.json', stores: ['links'], read, apply,
    fresh: () => false, // links made here before it first synced are kept too
  };

  // A picture this device has: one that came, or one on a link here.
  async function readPicture(name) {
    const came = await S.getMeta(picKey(name));
    if (came) return came;
    const notes = await notesNow();
    const id = Object.keys(notes).find((k) => notes[k].here && notes[k].pics.includes(name));
    const p = id && inOrder(await D().linkPictures(id))[notes[id].pics.indexOf(name)];
    return p ? new Uint8Array(p.bytes) : null;
  }
  const pictures = {
    app: 'links',
    folder: 'links/photos',
    listed: async () => [...new Set(Object.values(await notesNow()).flatMap((n) => n.pics))],
    here: async () => [...new Set([...Object.values(await notesNow()).filter((n) => n.here).flatMap((n) => n.pics), ...await S.getMeta(STAGED, [])])],
    read: readPicture,
    keep: async (name, bytes) => {
      await S.setMeta(picKey(name), bytes);
      await S.setMeta(STAGED, [...await S.getMeta(STAGED, []), name]);
    },
  };

  // Links whose pictures have all come get them now, all at once. True when any did.
  async function putTogether() {
    const notes = await notesNow();
    let any = false;
    for (const id of Object.keys(notes).filter((k) => !notes[k].here)) {
      const l = await D().getLink(id);
      const got = [];
      for (const name of notes[id].pics) got.push(await readPicture(name));
      if (!l || l.drawnAt !== notes[id].at || !got.length || got.some((b) => !b)) continue;
      const [cover, ...pages] = got.map((b) => ({ type: 'image/jpeg', bytes: b.slice().buffer }));
      await D().saveLink(l, { cover, pages });
      notes[id].here = true;
      any = true;
    }
    if (any) await S.setMeta(NOTES, notes);
    const wanted = new Set(Object.values(notes).filter((n) => !n.here).flatMap((n) => n.pics));
    const came = await S.getMeta(STAGED, []);
    const done = came.filter((name) => !wanted.has(name));
    for (const name of done) await S.setMeta(picKey(name), null);
    if (done.length) await S.setMeta(STAGED, came.filter((name) => wanted.has(name)));
    return any;
  }

  // One turn. { changed: something came in, more: pictures still to move };
  // { off: true } with no key, or for a notebook on its own.
  async function linkTurn() {
    if (!D() || !D().inSuite() || !(await S.syncKey())) return { off: true };
    const r = await S.syncNow(source);
    const moved = await S.movePhotos(pictures);
    const whole = await putTogether();
    return { changed: r.changedHere || whole, more: moved.more };
  }

  Object.assign(S, { pictureName, linkRecord, linkFrom, linkTurn });
})();
