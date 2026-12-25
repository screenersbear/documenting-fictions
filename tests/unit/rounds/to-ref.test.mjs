// rounds/data/to-ref.js: a yes passed to Ref as a 'new-client' link in
// df-links (who it is, their handle, the idea you had for them on the Dream
// list, their photo), only while A yes to shoot is switched on; and taken back while Ref hasn't
// started their board. Inside the suite only: on its own (rounds/STANDALONE.md)
// Rounds has no Ref.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadDFData, NodeBlob } from '../shared/_env.mjs';

let D;
let R; // rounds/data/to-ref.js
let db; // rounds/data/db.js
beforeEach(async () => {
  D = await loadDFData();
  db = await import('../../../rounds/data/db.js');
  R = await import('../../../rounds/data/to-ref.js');
  window.DF_SUITE = { get: () => null }; // inside the suite
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); delete window.DF_SUITE; });

const person = (o) => ({ id: 'ana', name: 'Ana Ruiz', group: 'client', instagram: 'ana.jpg', photoKey: '', ...o });
const linkOf = async (p) => R.refLinkFor(p);
const coverOf = async (l) => (await D.linkPictures(l.id))?.cover;
const bytesOf = (cover) => [...new Uint8Array(cover.bytes)];
// A talent photo kept in The Eye's database, as The Eye keeps it.
async function eyeKeeps(key, value) {
  const eye = await new Promise((ok, no) => {
    const r = indexedDB.open('starky-moodboards', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('images');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  await new Promise((ok) => { const tx = eye.transaction('images', 'readwrite'); tx.objectStore('images').put(value, key); tx.oncomplete = ok; });
  eye.close();
}

describe('passToRef', () => {
  it('makes their link to Ref: who, their handle and the idea you had for them, with their own photo', async () => {
    await db.savePhoto('ana', new Uint8Array([1, 2, 3]).buffer, 'image/png');
    await db.setSetting('dream', [{ id: 'd1', name: 'Ana Ruiz', idea: ' Underwater tea party ' }, { id: 'd2', name: 'Bo', idea: 'Not hers' }]);
    const p = person();
    await R.passToRef(p);
    const l = await linkOf(p);
    expect(l).toMatchObject({ fromApp: 'rounds', fromId: 'ana', toApp: 'ref', toId: '', type: 'new-client', name: 'Ana Ruiz', handle: 'ana.jpg', idea: 'Underwater tea party' });
    expect(l).not.toHaveProperty('pitched');
    const cover = await coverOf(l);
    expect(cover.type).toBe('image/png');
    expect(bytesOf(cover)).toEqual([1, 2, 3]);
  });
  it('calls a photo with no type a JPEG', async () => {
    await db.savePhoto('ana', new Uint8Array([9]).buffer, '');
    await R.passToRef(person());
    expect((await coverOf(await linkOf(person()))).type).toBe('image/jpeg');
  });
  it('takes their photo from The Eye when Rounds has none of its own', async () => {
    await eyeKeeps('s1__talent_t1', ['data:image/webp;base64,AQID']);
    const p = person({ photoKey: 's1__talent_t1' });
    await R.passToRef(p);
    const cover = await coverOf(await linkOf(p));
    expect(cover.type).toBe('image/webp');
    expect(bytesOf(cover)).toEqual([1, 2, 3]);
  });
  it("calls a photo from The Eye with no type a JPEG", async () => {
    await eyeKeeps('k', ['data:,AB']);
    vi.stubGlobal('fetch', async () => ({ blob: async () => new NodeBlob([new Uint8Array([7])]) }));
    await R.passToRef(person({ photoKey: 'k' }));
    const cover = await coverOf(await linkOf(person()));
    expect(cover.type).toBe('image/jpeg');
    expect(bytesOf(cover)).toEqual([7]);
  });
  it('passes them on with no photo when there is none, or it will not load', async () => {
    await R.passToRef(person());
    expect(await coverOf(await linkOf(person()))).toBeUndefined();
    await eyeKeeps('k', ['data:image/png;base64,AQ==']);
    vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
    await R.passToRef(person({ photoKey: 'k' }));
    expect(await linkOf(person())).toMatchObject({ type: 'new-client', name: 'Ana Ruiz' });
    await R.passToRef(person({ photoKey: 'nothing-there' }));
    expect(await linkOf(person())).toMatchObject({ type: 'new-client' });
  });
  it('puts one Ref had as postponed or canceled back on; one only tucked away stays so', async () => {
    await R.passToRef(person());
    const l = await linkOf(person());
    await D.saveLink({ ...l, off: 'canceled', offAt: 'x', tuckedAt: 'x' });
    await R.passToRef(person());
    const again = await linkOf(person());
    expect(again.id).toBe(l.id);
    for (const k of ['off', 'offAt', 'tuckedAt']) expect(again).not.toHaveProperty(k);
    await D.saveLink({ ...again, tuckedAt: 'x' });
    await R.passToRef(person());
    expect((await linkOf(person())).tuckedAt).toBe('x');
  });
  it("brings their link up to date, keeping it and the board Ref started; a pitch day from before 18 Dec goes", async () => {
    const first = await R.passToRef(person());
    expect(first.idea).toBe('');
    await D.saveLink({ ...first, toId: 'board-1', pitched: '2026-11-02' });
    await db.setSetting('dream', [{ id: 'd1', name: 'Someone', personId: 'ana', idea: 'Rooftop noir' }]);
    await R.passToRef(person({ name: 'Ana R.', instagram: '' }));
    const all = await D.linksWhere({ fromApp: 'rounds', fromId: 'ana', type: 'new-client' });
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ id: first.id, toId: 'board-1', name: 'Ana R.', handle: '', idea: 'Rooftop noir' });
    expect(all[0]).not.toHaveProperty('pitched');
  });
  it('passes no one on with A yes to shoot switched off, or outside the suite', async () => {
    window.DFConnect.setConnect('clients', false);
    expect(await R.passToRef(person())).toBeNull();
    expect(await linkOf(person())).toBeNull();
    window.DFConnect.setConnect('clients', true);
    const connect = window.DFConnect;
    delete window.DFConnect;
    expect(await R.passToRef(person())).toBeNull();
    window.DFConnect = connect;
    window.DFData = { ...D, saveLink: undefined };
    expect(await R.passToRef(person())).toBeNull();
    delete window.DFData;
    expect(await R.passToRef(person())).toBeNull();
    window.DFData = D;
    expect(await linkOf(person())).toBeNull();
  });
});

describe('refLinkFor', () => {
  it('is their link to Ref, and no one else\'s', async () => {
    await R.passToRef(person());
    await R.passToRef(person({ id: 'bo', name: 'Bo' }));
    expect((await linkOf(person())).name).toBe('Ana Ruiz');
    expect((await linkOf(person({ id: 'bo' }))).name).toBe('Bo');
    expect(await linkOf(person({ id: 'cy' }))).toBeNull();
  });
  it('is none outside the suite', async () => {
    delete window.DFConnect;
    expect(await linkOf(person())).toBeNull();
  });
});

describe('takeBackFromRef', () => {
  it('takes the link back while Ref has not started their board', async () => {
    await R.passToRef(person());
    await R.takeBackFromRef(person());
    expect(await linkOf(person())).toBeNull();
  });
  it('leaves a board already started, with everything in it', async () => {
    const l = await R.passToRef(person());
    await D.saveLink({ ...l, toId: 'board-1' });
    await R.takeBackFromRef(person());
    expect(await linkOf(person())).toMatchObject({ toId: 'board-1' });
  });
  it('does nothing for someone never passed on, or without the hand-offs loaded', async () => {
    await expect(R.takeBackFromRef(person())).resolves.toBeUndefined();
    delete window.DFConnect;
    await expect(R.takeBackFromRef(person())).resolves.toBeUndefined();
  });
});

describe('handOverRef and undoHandOver: two people made one', () => {
  const kept = person({ id: 'kay', name: 'Kay Ruiz', instagram: 'kay.r' });
  it("moves the other one's yes to the one kept, with the kept name and handle and its photo; Undo puts it back", async () => {
    await db.savePhoto('ana', new Uint8Array([4, 5]).buffer, 'image/png');
    await db.setSetting('dream', [{ id: 'd1', name: 'Ana Ruiz', idea: 'Desert opera' }]);
    const l = await R.passToRef(person());
    const was = await R.handOverRef(person(), kept);
    expect(was.link).toMatchObject({ id: l.id, fromId: 'ana' });
    expect(await linkOf(person())).toBeNull();
    const now = await linkOf(kept);
    expect(now).toMatchObject({ id: l.id, fromId: 'kay', name: 'Kay Ruiz', handle: 'kay.r', idea: 'Desert opera', toId: '' });
    expect(bytesOf(await coverOf(now))).toEqual([4, 5]);
    await R.undoHandOver(was);
    expect(await linkOf(kept)).toBeNull();
    expect(await linkOf(person())).toMatchObject({ id: l.id, name: 'Ana Ruiz' });
    expect(bytesOf(await coverOf(await linkOf(person())))).toEqual([4, 5]);
  });
  it("keeps the board Ref started for the other one, on the one kept", async () => {
    const l = await R.passToRef(person());
    await D.saveLink({ ...l, toId: 'board-1' });
    await R.handOverRef(person(), kept);
    expect(await linkOf(kept)).toMatchObject({ toId: 'board-1', name: 'Kay Ruiz' });
  });
  it("drops the other one's offer when the kept one has a yes of their own; Undo brings it back with its photo", async () => {
    await db.savePhoto('ana', new Uint8Array([6]).buffer, 'image/png');
    const other = await R.passToRef(person());
    const mine = await R.passToRef(kept);
    const was = await R.handOverRef(person(), kept);
    expect(await linkOf(person())).toBeNull();
    expect((await linkOf(kept)).id).toBe(mine.id);
    await R.undoHandOver(was);
    expect((await linkOf(person())).id).toBe(other.id);
    expect(bytesOf(await coverOf(await linkOf(person())))).toEqual([6]);
  });
  it("leaves both when each has a board started, and does nothing for someone never passed on", async () => {
    const other = await R.passToRef(person());
    await D.saveLink({ ...other, toId: 'board-1' });
    await R.passToRef(kept);
    expect(await R.handOverRef(person(), kept)).toBeNull();
    expect(await linkOf(person())).toMatchObject({ toId: 'board-1' });
    expect(await R.handOverRef(person({ id: 'cy' }), kept)).toBeNull();
  });
  it('keeps the link when its photo cannot be read, and Undo does nothing with nothing to put back or outside the suite', async () => {
    const l = await R.passToRef(person());
    vi.spyOn(D, 'linkPictures').mockRejectedValue(new Error('blocked'));
    const was = await R.handOverRef(person(), kept);
    expect(was.pictures).toBeNull();
    await R.undoHandOver(was);
    expect(await linkOf(person())).toMatchObject({ id: l.id });
    await expect(R.undoHandOver(null)).resolves.toBeUndefined();
    delete window.DF_SUITE;
    await expect(R.undoHandOver(was)).resolves.toBeUndefined();
  });
});

describe('Rounds on its own', () => {
  it('passes nothing to Ref, finds no link, and takes nothing back', async () => {
    const l = await R.passToRef(person());
    delete window.DF_SUITE;
    expect(await R.passToRef(person({ id: 'bo', name: 'Bo' }))).toBeNull();
    expect(await D.linksWhere({ fromApp: 'rounds', fromId: 'bo' })).toEqual([]);
    expect(await linkOf(person())).toBeNull();
    await R.takeBackFromRef(person());
    expect((await D.linksWhere({ fromApp: 'rounds', type: 'new-client' })).map((x) => x.id)).toEqual([l.id]);
  });
});

// A second yes used the first one's link, whose board was long started (24 Dec).
describe('a second yes', () => {
  const first = person({ pitch: { answer: 'yes', on: '2026-11-14' } });
  const second = person({ pitch: { answer: 'yes', on: '2026-12-24', earlier: [{ answer: 'yes', on: '2026-11-14' }] } });
  const links = () => D.linksWhere({ type: 'new-client' });
  const started = async (p) => D.saveLink({ ...(await R.passToRef(p)), toId: 'board1' });
  it('makes a link of its own once the first has its board', async () => {
    const old = await started(first);
    expect((await R.refLinkFor(first)).id).toBe(old.id);
    expect(await R.refLinkFor(second)).toBe(null);
    const now = await R.passToRef(second);
    expect(now.id).not.toBe(old.id);
    expect(now).toMatchObject({ toId: '', said: '2026-12-24 2' });
    expect(await links()).toHaveLength(2);
    await D.saveLink({ ...now, toId: 'board2' });
    expect((await R.refLinkFor(second)).toId).toBe('board2');
  });
  it('uses the first link again while Ref has not started it', async () => {
    const old = await R.passToRef(first);
    expect((await R.passToRef(second)).id).toBe(old.id);
    expect(await links()).toHaveLength(1);
  });
  it('a link from before says no day: it is the first yes\'s', async () => {
    await D.saveLink({ fromApp: 'rounds', fromId: 'ana', toApp: 'ref', toId: 'board1', type: 'new-client', name: 'Ana Ruiz' });
    expect((await R.refLinkFor(first)).toId).toBe('board1');
    expect(await R.refLinkFor(second)).toBe(null);
  });
});
