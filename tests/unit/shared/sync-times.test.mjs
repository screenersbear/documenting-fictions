// shared/data/sync-times.js: when each thing was changed, so the newest wins.
import { describe, it, expect, vi, afterEach } from 'vitest';

await import('../../../shared/data/sync-merge.js');
await import('../../../shared/data/sync-times.js');
const S = window.DFSyncParts;
const T = (d, h = 0) => `2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00.000Z`;
const ST = ['shoots'];
const NOW = T(20);
const text = (v) => S.canonical(v);

describe('timeOf', () => {
  it('a time, the same however it was written', () => {
    expect(S.timeOf(T(1))).toBe(T(1));
    expect(S.timeOf('2026-12-01T01:00:00+01:00')).toBe(T(1));
  });
  it("'' for anything else", () => {
    for (const v of ['', 'T', '2026-12-01', 'x2026-12-01T00:00:00Z', '2026-12-41T00:00:00Z', 5, null, undefined, {}]) expect(S.timeOf(v)).toBe('');
  });
});

describe('noteEdits', () => {
  const base = { shoots: { a: { id: 'a', title: 'A', notes: 'n' } } };
  const lists = (...shoots) => ({ shoots });
  it('dates only what changed since the agreed copy', () => {
    expect(S.noteEdits(ST, lists({ id: 'a', title: 'B', notes: 'n' }), base, {}, NOW)).toEqual({ shoots: { a: { title: { at: NOW, v: '"B"' } } } });
    expect(S.noteEdits(ST, lists({ id: 'a', title: 'A', notes: 'n' }), base, {}, NOW)).toEqual({});
  });
  it('a change keeps the time it was first seen, until it is changed again', () => {
    const first = S.noteEdits(ST, lists({ id: 'a', title: 'B', notes: 'n' }), base, {}, T(1));
    expect(S.noteEdits(ST, lists({ id: 'a', title: 'B', notes: 'n' }), base, first, T(2)).shoots.a.title.at).toBe(T(1));
    expect(S.noteEdits(ST, lists({ id: 'a', title: 'C', notes: 'n' }), base, first, T(2)).shoots.a.title.at).toBe(T(2));
    expect(S.noteEdits(ST, lists({ id: 'a', title: 'A', notes: 'n' }), base, first, T(2))).toEqual({}); // put back
  });
  it('a field taken away, and a record that is new here, count too', () => {
    expect(S.noteEdits(ST, lists({ id: 'a', title: 'A' }), base, {}, NOW)).toEqual({ shoots: { a: { notes: { at: NOW, v: 'null' } } } });
    expect(Object.keys(S.noteEdits(ST, lists({ id: 'b', title: 'x' }), base, {}, NOW).shoots.b)).toEqual(['id', 'title']);
  });
  it("goes by the record's own updatedAt when it moved on, never by one in the future or not newer", () => {
    const b = { shoots: { a: { id: 'a', t: 1, updatedAt: T(5) } } };
    const at = (updatedAt) => S.noteEdits(ST, lists({ id: 'a', t: 2, updatedAt }), b, {}, NOW).shoots.a.t.at;
    expect(at(T(7))).toBe(T(7));
    expect(at(NOW)).toBe(NOW);
    expect(at(T(25))).toBe(NOW);
    expect(at(T(5))).toBe(NOW);
    expect(at(T(4))).toBe(NOW);
  });
  it('a value that came from the other side has the time it was changed there', () => {
    const from = (store, id, k, v) => (store === 'shoots' && id === 'a' && k === 'title' && v === '"B"' ? T(3) : '');
    expect(S.noteEdits(ST, lists({ id: 'a', title: 'B', notes: 'm' }), base, {}, NOW, from).shoots.a).toEqual({ title: { at: T(3), v: '"B"' }, notes: { at: NOW, v: '"m"' } });
  });
  it('never synced: no edits; odd lists and records are passed over', () => {
    expect(S.noteEdits(ST, lists({ id: 'a' }), null, {}, NOW)).toEqual({});
    expect(S.noteEdits(ST, { shoots: 'x' }, base, {}, NOW)).toEqual({});
    expect(S.noteEdits(ST, null, base, {}, NOW)).toEqual({});
    expect(S.noteEdits(ST, lists(null, 'x', { title: 'no id' }), base, {}, NOW)).toEqual({});
  });
  it('a store the agreed copy never had, and numbers as ids', () => {
    expect(S.noteEdits(['ideas'], { ideas: [{ id: 1, t: 'x' }] }, base, {}, NOW).ideas['1'].t).toEqual({ at: NOW, v: '"x"' });
  });
});

describe('laterThere', () => {
  const edits = { shoots: { a: { title: { at: T(5), v: '"m"' } } } };
  const file = (at, savedAt = T(9)) => ({ savedAt, edited: { shoots: { a: { title: at } } } });
  it('true only when the other side changed it after', () => {
    expect(S.laterThere(edits, file(T(6)))('shoots', 'a', 'title')).toBe(true);
    expect(S.laterThere(edits, file(T(4)))('shoots', 'a', 'title')).toBe(false);
    expect(S.laterThere(edits, file(T(5)))('shoots', 'a', 'title')).toBe(false);
  });
  it('a file with no time for it: when the file was last written', () => {
    expect(S.laterThere(edits, { savedAt: T(9) })('shoots', 'a', 'title')).toBe(true);
    expect(S.laterThere(edits, { savedAt: T(4) })('shoots', 'a', 'title')).toBe(false);
    expect(S.laterThere(edits, file('x', T(4)))('shoots', 'a', 'title')).toBe(false);
  });
  it('no times at all: this side stays', () => {
    expect(S.laterThere({}, null)('shoots', 'a', 'title')).toBe(false);
    expect(S.laterThere(edits, { savedAt: 'T' })('shoots', 'a', 'title')).toBe(false);
  });
  it('nothing noted here: theirs, if it has a time', () => { expect(S.laterThere({}, file(T(1)))('shoots', 'a', 'title')).toBe(true); });
});

describe('fromFile', () => {
  const file = { savedAt: T(9), edited: { shoots: { a: { title: T(3) } } }, data: { shoots: [null, {}, { id: 'a', title: 'B', notes: 'n' }] } };
  it("the file's time for a value that is as the file has it", () => {
    expect(S.fromFile(file)('shoots', 'a', 'title', text('B'))).toBe(T(3));
    expect(S.fromFile(file)('shoots', 'a', 'notes', text('n'))).toBe(T(9));
  });
  it("'' for another value, a record or store it hasn't got, or no file", () => {
    expect(S.fromFile(file)('shoots', 'a', 'title', text('C'))).toBe('');
    expect(S.fromFile(file)('shoots', 'z', 'title', text('B'))).toBe('');
    expect(S.fromFile(file)('ideas', 'a', 'title', text('B'))).toBe('');
    expect(S.fromFile(null)('shoots', 'a', 'title', text('B'))).toBe('');
  });
});

describe('editedTimes', () => {
  const data = { shoots: [{ id: 'a', title: 'B', notes: 'n' }] };
  it("this device's edits over the file's times", () => {
    const edits = { shoots: { a: { title: { at: T(5), v: text('B') } } } };
    const file = { edited: { shoots: { a: { title: T(2), notes: T(3) } } } };
    expect(S.editedTimes(ST, data, edits, file, NOW)).toEqual({ shoots: { a: { title: T(5), notes: T(3) } } });
  });
  it("an edit that lost isn't dated as this device's", () => {
    const edits = { shoots: { a: { title: { at: T(5), v: text('mine') } } } };
    expect(S.editedTimes(ST, data, edits, { edited: { shoots: { a: { title: T(6) } } } }, NOW)).toEqual({ shoots: { a: { title: T(6) } } });
  });
  it('drops a record that is gone, times past 90 days, and what is not a time', () => {
    const edited = { shoots: { gone: { title: T(5) }, a: { title: '2026-09-20T00:00:00.000Z', notes: 'x' } } };
    expect(S.editedTimes(ST, data, {}, { edited }, NOW)).toEqual({});
    edited.shoots.a.title = '2026-09-23T00:00:00.000Z';
    expect(S.editedTimes(ST, data, {}, { edited }, NOW)).toEqual({ shoots: { a: { title: '2026-09-23T00:00:00.000Z' } } });
  });
  it('no file yet, no edits, or odd lists: none', () => {
    expect(S.editedTimes(ST, data, {}, null, NOW)).toEqual({});
    expect(S.editedTimes(ST, { shoots: 'x' }, {}, null, NOW)).toEqual({});
  });
});

describe('loading', () => {
  const load = async () => { vi.resetModules(); await import('../../../shared/data/sync-times.js'); };
  afterEach(() => { window.DFSyncParts = S; });
  it('starts the shared set of parts when it is the first one there', async () => {
    delete window.DFSyncParts;
    await load();
    expect(Object.keys(window.DFSyncParts)).toEqual(['timeOf', 'noteEdits', 'laterThere', 'fromFile', 'editedTimes']);
  });
  it('adds to the set when another part made it', async () => {
    const parts = (window.DFSyncParts = { other: 1 });
    await load();
    expect(window.DFSyncParts).toBe(parts);
    expect(parts).toMatchObject({ other: 1, timeOf: expect.any(Function) });
  });
});
