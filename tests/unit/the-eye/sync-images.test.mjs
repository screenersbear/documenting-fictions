// the-eye/components/sync-images.js: The Eye's rows of photos as sync
// carries them, and back.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/sync-images.js');

const ed = {};
window.EyeParts.addSyncImages(ed);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const jpg = (b64) => `data:image/jpeg;base64,${b64}`;

describe('addSyncImages', () => {
  it('adds its helpers', () => {
    expect(Object.keys(ed)).toEqual(['syncableKey', 'hashText', 'splitDataUrl', 'dataUrlOf', 'itemsOf', 'rowImages', 'picIds', 'picPlaces', 'imageRecords', 'imageChanges', 'onePhotoKey', 'joinItems']);
  });
  it('keeps the parts already on window.EyeParts', async () => {
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/sync-images.js');
    expect(window.EyeParts.other).toBe(1);
    expect(typeof window.EyeParts.addSyncImages).toBe('function');
  });
});

describe('syncableKey', () => {
  it('travels: a shoot\'s rows', () => {
    for (const k of ['s1', 's1__final', 's1__cover', 's1__talent_t1', 'j1__journal', 'x__sticker']) expect(ed.syncableKey(k)).toBe(true);
  });
  it('stays: private keys, empty and odd keys', () => {
    for (const k of ['__update_reload__', '_', '', null, undefined, 3, {}]) expect(ed.syncableKey(k)).toBe(k === '_');
  });
});

describe('hashText', () => {
  it('the same text gives the same name; another text another', () => {
    expect(ed.hashText('abc')).toBe(ed.hashText('abc'));
    expect(ed.hashText('abc')).not.toBe(ed.hashText('abd'));
    expect(ed.hashText('ab')).not.toBe(ed.hashText('ba'));
  });
  it('is 16 hex letters then the length', () => {
    expect(ed.hashText('')).toMatch(/^[0-9a-f]{16}0$/);
    expect(ed.hashText('x'.repeat(36))).toMatch(/^[0-9a-f]{16}10$/);
    expect(ed.hashText('abc')).toBe('7a91f9f91ac18c8d3'); // the same on every device, every version
  });
  it('a very long text and odd input', () => {
    expect(ed.hashText('y'.repeat(500000))).toMatch(/^[0-9a-f]{16}apsw$/);
    expect(ed.hashText(12)).toBe(ed.hashText('12'));
  });
});

describe('splitDataUrl / dataUrlOf', () => {
  it('a picture kept as text: its type and bytes', () => {
    expect(ed.splitDataUrl('data:image/png;base64,QUJD')).toEqual({ type: 'image/png', b64: 'QUJD' });
    expect(ed.splitDataUrl('data:image/jpeg;name=a.jpg;base64,QQ==')).toEqual({ type: 'image/jpeg', b64: 'QQ==' });
  });
  it('anything else is null', () => {
    for (const v of ['https://x/y.jpg', 'data:image/png,abc', 'data:;base64,QQ', 'data:image/png;base64,', ' data:image/png;base64,QQ', null, 5]) expect(ed.splitDataUrl(v)).toBeNull();
  });
  it('and back, jpeg when the type is unknown', () => {
    expect(ed.dataUrlOf('image/png', 'QQ')).toBe('data:image/png;base64,QQ');
    expect(ed.dataUrlOf(undefined, 'QQ')).toBe('data:image/jpeg;base64,QQ');
    expect(ed.dataUrlOf('', 'QQ')).toBe(jpg('QQ'));
  });
});

describe('itemsOf / rowImages', () => {
  const row = [{ src: jpg('QUJD'), caption: 'Rooftop', w: 2 }, { src: 'https://x/y.jpg', caption: '' }];
  it('a row travels as names, types and captions, never the pictures', () => {
    const items = ed.itemsOf(row);
    expect(items).toEqual([{ caption: 'Rooftop', w: 2, h: ed.hashText('QUJD'), t: 'image/jpeg' }, { src: 'https://x/y.jpg', caption: '' }]);
    expect(row[0].src).toBe(jpg('QUJD'));
  });
  it('the same picture with another header has the same name', () => {
    expect(ed.itemsOf([{ src: 'data:image/jpeg;name=a;base64,QUJD' }])[0].h).toBe(ed.itemsOf([{ src: jpg('QUJD') }])[0].h);
  });
  it('empty, and odd rows', () => {
    expect(ed.itemsOf([])).toEqual([]);
    expect(ed.itemsOf(null)).toEqual([]);
    expect(ed.itemsOf([null, 'x', { caption: 'no picture' }])).toEqual([{ caption: 'no picture' }]);
  });
  it('back again once every picture is here', () => {
    const items = ed.itemsOf(row);
    const b64Of = vi.fn(h => (h === items[0].h ? 'QUJD' : null));
    expect(ed.rowImages(items, b64Of)).toEqual([{ caption: 'Rooftop', w: 2, src: jpg('QUJD') }, { src: 'https://x/y.jpg', caption: '' }]);
    expect(b64Of).toHaveBeenCalledTimes(1);
  });
  it('null while a picture is missing', () => {
    expect(ed.rowImages([{ h: 'a', t: 'image/png' }, { h: 'b' }], h => (h === 'a' ? 'QQ' : undefined))).toBeNull();
    expect(ed.rowImages([{ h: 'b' }], () => '')).toBeNull();
  });
  it('an empty row, and odd items', () => {
    expect(ed.rowImages([], () => null)).toEqual([]);
    expect(ed.rowImages(null, () => null)).toEqual([]);
    expect(ed.rowImages([null, 7, { h: 3, caption: 'c' }], () => null)).toEqual([{ h: 3, caption: 'c' }]);
  });
});

describe('picIds', () => {
  it('the pictures in the records, once each', () => {
    expect(ed.picIds([{ id: 'a', items: [{ h: 'p1' }, { h: 'p2' }] }, { id: 'b', items: [{ h: 'p1' }, { src: 'x' }, null, { h: 4 }] }])).toEqual(['p1', 'p2']);
  });
  it('none from nothing or odd records', () => {
    expect(ed.picIds([])).toEqual([]);
    expect(ed.picIds(null)).toEqual([]);
    expect(ed.picIds([null, { id: 'a' }, { items: 'x' }])).toEqual([]);
  });
});

describe('picPlaces', () => {
  it('where each picture is first found', () => {
    const at = ed.picPlaces({ a: [{ h: 'p1' }, { h: 'p2' }], b: [{ src: 'x' }, { h: 'p1' }, { h: 'p3' }] });
    expect([...at]).toEqual([['p1', ['a', 0]], ['p2', ['a', 1]], ['p3', ['b', 2]]]);
  });
  it('nothing from nothing or odd rows', () => {
    expect(ed.picPlaces({}).size).toBe(0);
    expect(ed.picPlaces(null).size).toBe(0);
    expect(ed.picPlaces({ a: 'x', b: [null, { h: 1 }] }).size).toBe(0);
  });
});

describe('imageRecords', () => {
  it('this device\'s rows with the waiting ones over them, in key order', () => {
    expect(ed.imageRecords({ b: [1], a: [2] }, { b: [3], c: [4] })).toEqual([{ id: 'a', items: [2] }, { id: 'b', items: [3] }, { id: 'c', items: [4] }]);
  });
  it('none from nothing', () => {
    expect(ed.imageRecords({}, {})).toEqual([]);
    expect(ed.imageRecords(null, undefined)).toEqual([]);
  });
});

describe('imageChanges', () => {
  const index = { a: [{ h: '1' }], b: [{ h: '2' }], constructor: undefined };
  delete index.constructor;
  it('new and changed rows are written; rows gone there go here', () => {
    const c = ed.imageChanges(index, [{ id: 'a', items: [{ h: '1' }] }, { id: 'b', items: [{ h: '9' }] }, { id: 'c', items: [] }], same);
    expect(c.put.map(r => r.id)).toEqual(['b', 'c']);
    expect(c.gone).toEqual([]);
    expect(ed.imageChanges(index, [{ id: 'b', items: [{ h: '2' }] }], same)).toEqual({ put: [], gone: ['a'] });
  });
  it('a key named like a built-in is still a new row', () => {
    expect(ed.imageChanges({}, [{ id: 'constructor', items: [] }], same).put).toHaveLength(1);
  });
  it('private keys and odd records never come in', () => {
    expect(ed.imageChanges({}, [{ id: '__update_reload__', items: [] }, null, { items: [] }], same)).toEqual({ put: [], gone: [] });
  });
  it('a bad synced copy takes every row away; nothing here takes all of theirs', () => {
    expect(ed.imageChanges(index, 'x', same)).toEqual({ put: [], gone: ['a', 'b'] });
    expect(ed.imageChanges(null, [{ id: 'a', items: [] }], same).put).toHaveLength(1);
  });
});

describe('onePhotoKey', () => {
  it('a cover, a talent photo and a sticker hold one photo', () => {
    for (const k of ['s1__cover', 's1__talent_t1', 's1__talent_', 'x__sticker']) expect(ed.onePhotoKey(k)).toBe(true);
  });
  it('mood boards, finals and Reflections rows hold many', () => {
    for (const k of ['s1', 's1__final', 's1__cover2', 'cover', '', null]) expect(ed.onePhotoKey(k)).toBe(false);
  });
});

// Finals added on two devices at once (22 Dec): both batches stay.
describe('joinItems', () => {
  const p = (h, caption = '') => ({ h, caption });
  const names = list => list.map(x => x.h).join('');
  it('keeps what each side added, the other device first', () => {
    expect(names(ed.joinItems([p('a')], [p('a'), p('m')], [p('a'), p('t')], same))).toBe('atm');
    expect(names(ed.joinItems(undefined, [p('m')], [p('t')], same))).toBe('tm');
  });
  it('what either side took away goes', () => {
    expect(names(ed.joinItems([p('a'), p('b'), p('c')], [p('b'), p('c')], [p('a'), p('b')], same))).toBe('b');
  });
  it('a caption changed on one side is kept; on both, the other device\'s', () => {
    const join = (m, t) => ed.joinItems([p('a', 'old')], [p('a', m)], [p('a', t)], same).map(x => x.caption).join();
    expect(join('mine', 'old')).toBe('mine');
    expect(join('old', 'theirs')).toBe('theirs');
    expect(join('mine', 'theirs')).toBe('theirs');
  });
  it('the same photo twice in a row stays twice', () => {
    expect(names(ed.joinItems([p('a'), p('a')], [p('a'), p('a'), p('m')], [p('a'), p('a')], same))).toBe('aam');
    expect(names(ed.joinItems([p('a'), p('a')], [p('a')], [p('a'), p('a')], same))).toBe('a');
    expect(names(ed.joinItems([p('a')], [p('a'), p('a'), p('a')], [p('a')], same))).toBe('aaa');
  });
  it('photos kept as links have no name, and are told apart by what they are', () => {
    expect(ed.joinItems([], [{ src: 'x' }], [{ src: 'y' }, { src: 'x' }], same)).toEqual([{ src: 'y' }, { src: 'x' }]);
    expect(ed.joinItems([], [{ src: 'x' }, null], [{ src: 'y' }, null], same)).toEqual([{ src: 'y' }, null, { src: 'x' }]);
  });
  it('nothing, or lists that are not lists', () => {
    expect(ed.joinItems(null, null, null, same)).toEqual([]);
    expect(names(ed.joinItems('x', [p('m')], 3, same))).toBe('m');
  });
});
