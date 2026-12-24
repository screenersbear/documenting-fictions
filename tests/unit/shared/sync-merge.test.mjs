// shared/data/sync-merge.js: putting two devices' copies together.
import { describe, it, expect, vi } from 'vitest';

delete window.DFSyncParts;
await import('../../../shared/data/sync-merge.js');
const S = window.DFSyncParts;

describe('sync-merge.js', () => {
  it('keeps the parts already on window.DFSyncParts', async () => {
    window.DFSyncParts.other = 1;
    vi.resetModules();
    await import('../../../shared/data/sync-merge.js');
    expect(window.DFSyncParts.other).toBe(1);
    expect(typeof window.DFSyncParts.planSync).toBe('function');
  });
});

describe('canonical', () => {
  it('writes objects with their keys sorted, so key order never matters', () => {
    expect(S.canonical({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
    expect(S.canonical({ a: 1, b: 2 })).toBe(S.canonical({ b: 2, a: 1 }));
  });
  it('keeps the order of lists, and leaves out undefined fields', () => {
    expect(S.canonical([2, 1])).toBe('[2,1]');
    expect(S.canonical({ a: undefined, b: null })).toBe('{"b":null}');
  });
  it('writes plain values as JSON, and undefined as null', () => {
    expect(S.canonical('x')).toBe('"x"');
    expect(S.canonical(0)).toBe('0');
    expect(S.canonical(undefined)).toBe('null');
    expect(S.canonical(null)).toBe('null');
    expect(S.canonical([])).toBe('[]');
    expect(S.canonical({})).toBe('{}');
  });
});

describe('same', () => {
  it('is true for the same data in any key order', () => {
    expect(S.same({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toBe(true);
  });
  it('is false when anything differs', () => {
    expect(S.same({ a: 1 }, { a: 2 })).toBe(false);
    expect(S.same([1, 2], [2, 1])).toBe(false);
    expect(S.same('1', 1)).toBe(false);
  });
  it('treats a missing value and undefined alike', () => {
    expect(S.same(undefined, undefined)).toBe(true);
    expect(S.same({ a: undefined }, {})).toBe(true);
  });
});

describe('mergeRecord', () => {
  const b = { id: 1, title: 'A', notes: 'n', tag: 't' };
  it('keeps both sides when they changed different fields', () => {
    const r = S.mergeRecord(b, { ...b, title: 'Mine' }, { ...b, notes: 'Theirs' });
    expect(r).toEqual({ record: { id: 1, title: 'Mine', notes: 'Theirs', tag: 't' }, clash: false });
  });
  it("takes this device's value when the same field changed on both, and says so", () => {
    const r = S.mergeRecord(b, { ...b, title: 'Mine' }, { ...b, title: 'Theirs' });
    expect(r).toEqual({ record: { ...b, title: 'Mine' }, clash: true });
  });
  it('takes a field added on the other side, and drops one removed there', () => {
    const { tag, ...noTag } = b;
    const r = S.mergeRecord(b, { ...b }, { ...noTag, extra: 'x' });
    expect(r).toEqual({ record: { id: 1, title: 'A', notes: 'n', extra: 'x' }, clash: false });
  });
  it('with no base, a field that differs is a clash and this side keeps it', () => {
    const r = S.mergeRecord(undefined, { id: 1, a: 1 }, { id: 1, a: 2, c: 3 });
    expect(r).toEqual({ record: { id: 1, a: 1, c: 3 }, clash: true });
  });
  it("joining, a clash takes the other side's value", () => {
    const r = S.mergeRecord(undefined, { id: 1, a: 1, b: 5 }, { id: 1, a: 2 }, true);
    expect(r).toEqual({ record: { id: 1, a: 2, b: 5 }, clash: true });
  });
  it('the same change made on both sides is no clash', () => {
    const r = S.mergeRecord(b, { ...b, title: 'Z' }, { ...b, title: 'Z' });
    expect(r).toEqual({ record: { ...b, title: 'Z' }, clash: false });
  });
});

describe('a clash: the newest wins, or the two are put together', () => {
  const b = { id: 1, a: 0, list: [1] };
  const [mine, theirs] = [{ id: 1, a: 1, list: [1, 2] }, { id: 1, a: 2, list: [1, 3] }];
  it('later says which field was changed last on the other side', () => {
    const r = S.mergeRecord(b, mine, theirs, false, { later: (k) => k === 'a' });
    expect(r).toEqual({ record: { id: 1, a: 2, list: [1, 2] }, clash: true });
  });
  it('join puts the two together, or leaves it to the times', () => {
    const join = (k, bv, mv, tv) => (k === 'list' ? [bv.length, ...mv, ...tv] : undefined);
    expect(S.mergeRecord(b, mine, theirs, false, { join, later: () => true }).record).toEqual({ id: 1, a: 2, list: [1, 1, 2, 1, 3] });
    expect(S.mergeRecord(b, mine, theirs, true, { join }).record.list).toEqual([1, 3]); // a device joining takes the synced copy's
    expect(S.mergeRecord(undefined, mine, theirs, true, { join: (k, bv, mv, tv) => (k === 'list' ? [...mv, ...tv] : undefined), joinFirst: true }).record).toEqual({ id: 1, a: 2, list: [1, 2, 1, 3] }); // unless it says to
  });
  it('planSync asks by list, record and field', () => {
    const asked = [];
    const p = S.planSync(['x'], { x: [mine] }, { x: [theirs] }, { x: { 1: b } }, {
      later: (...at) => { asked.push(at); return true; },
      join: (store, id, k, ...sides) => (k === 'list' ? [store, id, ...sides] : undefined),
    });
    expect(asked).toEqual([['x', '1', 'a']]);
    expect(p.data.x[0]).toEqual({ id: 1, a: 2, list: ['x', '1', [1], [1, 2], [1, 3]] });
  });
});

describe('mergeOne', () => {
  const b = { id: 1, a: 1 };
  it('the same on both sides: kept as it is', () => {
    const mine = { id: 1, a: 2 };
    const r = S.mergeOne(b, mine, { a: 2, id: 1 });
    expect(r.keep).toBe(mine);
    expect(r.clash).toBe(false);
  });
  it('changed on both: put together field by field', () => {
    expect(S.mergeOne({ id: 1, a: 1, b: 1 }, { id: 1, a: 2, b: 1 }, { id: 1, a: 1, b: 2 })).toEqual({ keep: { id: 1, a: 2, b: 2 }, clash: false });
    expect(S.mergeOne(b, { id: 1, a: 2 }, { id: 1, a: 3 })).toEqual({ keep: { id: 1, a: 2 }, clash: true });
  });
  it('new on one side (no base): kept', () => {
    expect(S.mergeOne(undefined, b, undefined)).toEqual({ keep: b, clash: false });
    expect(S.mergeOne(undefined, undefined, b)).toEqual({ keep: b, clash: false });
  });
  it('gone on the other side and unchanged here: it goes', () => {
    expect(S.mergeOne(b, { ...b }, undefined)).toEqual({ keep: null, clash: false });
    expect(S.mergeOne(b, undefined, { ...b })).toEqual({ keep: null, clash: false });
  });
  it('gone on one side but changed on the other: the changed copy stays', () => {
    expect(S.mergeOne(b, { id: 1, a: 5 }, undefined)).toEqual({ keep: { id: 1, a: 5 }, clash: false });
    expect(S.mergeOne(b, undefined, { id: 1, a: 6 })).toEqual({ keep: { id: 1, a: 6 }, clash: false });
  });
});

describe('mergeList', () => {
  it("keeps this side's order, then what's new from the other side in its order", () => {
    const r = S.mergeList([{ id: 'b' }, { id: 'a' }], [{ id: 'a' }, { id: 'd' }, { id: 'c' }], {});
    expect(r.list.map((x) => x.id)).toEqual(['b', 'a', 'd', 'c']);
    expect(r.clashes).toBe(0);
  });
  it('counts the clashes and drops what was deleted on one side', () => {
    const base = { 1: { id: 1, t: 'x' }, 2: { id: 2, t: 'y' } };
    const r = S.mergeList([{ id: 1, t: 'mine' }, { id: 2, t: 'y' }], [{ id: 1, t: 'theirs' }], base);
    expect(r.list).toEqual([{ id: 1, t: 'mine' }]);
    expect(r.clashes).toBe(1);
  });
  it('matches ids as text, so 1 and "1" are one record', () => {
    const r = S.mergeList([{ id: 1, t: 'a' }], [{ id: '1', t: 'a' }], undefined);
    expect(r.list).toHaveLength(1);
  });
  it('skips anything that is not a record with an id, and lists that are not lists', () => {
    const r = S.mergeList([null, 'x', { t: 1 }, { id: true }, { id: 'ok' }], 'not a list', null);
    expect(r.list).toEqual([{ id: 'ok' }]);
    expect(S.mergeList(undefined, undefined, undefined)).toEqual({ list: [], clashes: 0 });
  });
  it('carries a very long list whole', () => {
    const many = Array.from({ length: 2000 }, (_, i) => ({ id: `s${i}`, n: i }));
    const r = S.mergeList(many, many.slice(0, 1000), {});
    expect(r.list).toHaveLength(2000);
  });
});

describe('baseOf', () => {
  it('keys every list by id', () => {
    expect(S.baseOf({ shoots: [{ id: 'a', x: 1 }], settings: [] })).toEqual({ shoots: { a: { id: 'a', x: 1 } }, settings: {} });
  });
  it('is empty for no lists', () => {
    expect(S.baseOf({})).toEqual({});
  });
  it('leaves out records with no id', () => {
    expect(S.baseOf({ s: [{ x: 1 }, { id: 2 }] })).toEqual({ s: { 2: { id: 2 } } });
  });
});

describe('planSync', () => {
  const STORES = ['shoots', 'settings'];
  it('a first sync with nothing on the other side sends everything', () => {
    const mine = { shoots: [{ id: 'a' }], settings: [{ id: 'k', value: 1 }] };
    const p = S.planSync(STORES, mine, null, null);
    expect(p.data).toEqual(mine);
    expect(p.changedHere).toBe(false);
    expect(p.changedThere).toBe(true);
    expect(p.clashes).toBe(0);
    expect(p.base).toEqual({ shoots: { a: { id: 'a' } }, settings: { k: { id: 'k', value: 1 } } });
  });
  it('a new device takes everything from the other side', () => {
    const theirs = { shoots: [{ id: 'a' }, { id: 'b' }], settings: [] };
    const p = S.planSync(STORES, { shoots: [], settings: [] }, theirs, null);
    expect(p.data).toEqual(theirs);
    expect(p.changedHere).toBe(true);
    expect(p.changedThere).toBe(false);
  });
  // Starky, 12 Dec: two devices open at once rewrote layouts.json back and
  // forth every few seconds, each putting the same photos in its own order.
  it('the same records in another order: nothing to take in, nothing to send', () => {
    const mac = { shoots: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], settings: [{ id: 'k', value: 1 }] };
    const phone = { shoots: [{ id: 'c' }, { id: 'a' }, { id: 'b' }], settings: [{ id: 'k', value: 1 }] };
    const p = S.planSync(STORES, mac, phone, S.baseOf(mac));
    expect(p.changedHere).toBe(false);
    expect(p.changedThere).toBe(false);
    expect(p.data.shoots.map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });
  it('another order with one record changed there: only that change is taken in, nothing sent', () => {
    const base = S.baseOf({ shoots: [{ id: 'a', t: 1 }, { id: 'b', t: 1 }] });
    const p = S.planSync(['shoots'], { shoots: [{ id: 'a', t: 1 }, { id: 'b', t: 1 }] }, { shoots: [{ id: 'b', t: 2 }, { id: 'a', t: 1 }] }, base);
    expect(p.changedHere).toBe(true);
    expect(p.changedThere).toBe(false);
    expect(p.data.shoots).toEqual([{ id: 'a', t: 1 }, { id: 'b', t: 2 }]);
  });
  it('another order with a record gone here: that still goes there', () => {
    const base = S.baseOf({ shoots: [{ id: 'a' }, { id: 'b' }] });
    const p = S.planSync(['shoots'], { shoots: [{ id: 'b' }] }, { shoots: [{ id: 'b' }, { id: 'a' }] }, base);
    expect(p.changedHere).toBe(false);
    expect(p.changedThere).toBe(true);
    expect(p.data.shoots).toEqual([{ id: 'b' }]);
  });
  it('records without an id still count, in their order', () => {
    expect(S.planSync(['shoots'], { shoots: [{ x: 1 }] }, { shoots: [{ x: 2 }] }, {}).changedThere).toBe(true);
  });
  it('nothing new on either side: nothing to take in, nothing to send', () => {
    const both = { shoots: [{ id: 'a', t: 1 }], settings: [] };
    const p = S.planSync(STORES, both, JSON.parse(JSON.stringify(both)), S.baseOf(both));
    expect(p.changedHere).toBe(false);
    expect(p.changedThere).toBe(false);
  });
  it('a reflection written on the phone and a title changed on the Mac both survive', () => {
    const base = { shoots: { a: { id: 'a', title: 'Old', reflection: '' } } };
    const mac = { shoots: [{ id: 'a', title: 'New', reflection: '' }], settings: [] };
    const phone = { shoots: [{ id: 'a', title: 'Old', reflection: 'It was alive' }], settings: [] };
    const p = S.planSync(STORES, mac, phone, base);
    expect(p.data.shoots).toEqual([{ id: 'a', title: 'New', reflection: 'It was alive' }]);
    expect(p.changedHere).toBe(true);
    expect(p.changedThere).toBe(true);
  });
  it("a device joining (no base) takes the synced copy's values where they differ", () => {
    const mine = { shoots: [], settings: [{ id: 'titleDisplayMode', value: 'talent' }, { id: 'mine', value: 1 }] };
    const theirs = { shoots: [{ id: 'a' }], settings: [{ id: 'titleDisplayMode', value: 'title' }] };
    const p = S.planSync(STORES, mine, theirs, null);
    expect(p.data.settings).toEqual([{ id: 'titleDisplayMode', value: 'title' }, { id: 'mine', value: 1 }]);
    expect(p.clashes).toBe(1);
  });
  it('after joining, a clash keeps this side again', () => {
    const base = { shoots: {}, settings: { k: { id: 'k', value: 0 } } };
    const p = S.planSync(STORES, { settings: [{ id: 'k', value: 1 }] }, { settings: [{ id: 'k', value: 2 }] }, base);
    expect(p.data.settings).toEqual([{ id: 'k', value: 1 }]);
  });
  it('mergeOne and mergeList pass joining on', () => {
    expect(S.mergeOne(undefined, { id: 1, a: 1 }, { id: 1, a: 2 }, true).keep).toEqual({ id: 1, a: 2 });
    expect(S.mergeList([{ id: 1, a: 1 }], [{ id: 1, a: 2 }], {}, true).list).toEqual([{ id: 1, a: 2 }]);
    expect(S.mergeList([{ id: 1, a: 1 }], [{ id: 1, a: 2 }], {}).list).toEqual([{ id: 1, a: 1 }]);
  });
  it('missing lists on either side count as empty', () => {
    const p = S.planSync(STORES, {}, { shoots: [{ id: 'z' }] }, {});
    expect(p.data).toEqual({ shoots: [{ id: 'z' }], settings: [] });
    expect(S.planSync(STORES, undefined, undefined, undefined).data).toEqual({ shoots: [], settings: [] });
  });
  it('adds up the clashes over every list', () => {
    const base = { shoots: { a: { id: 'a', t: 0 } }, settings: { k: { id: 'k', value: 0 } } };
    const mine = { shoots: [{ id: 'a', t: 1 }], settings: [{ id: 'k', value: 1 }] };
    const theirs = { shoots: [{ id: 'a', t: 2 }], settings: [{ id: 'k', value: 2 }] };
    expect(S.planSync(STORES, mine, theirs, base).clashes).toBe(2);
  });
});
