// rounds/data/merge.js: how sync combines this phone's records with
// rounds.json's, field by field, the most recent change winning a clash.
import { describe, it, expect } from 'vitest';
import {
  STORES, canonical, dataKey, content, sameContent, getPath, setPath, mergeFields, planMerge, fileData, nextBase,
} from '../../../rounds/data/merge.js';

const NOW = '2026-11-14T12:00:00.000Z';
const t = (h) => `2026-11-14T${String(h).padStart(2, '0')}:00:00.000Z`;
const person = (id, fields = {}, at = t(1)) => ({ id, name: id, group: 'new', note: '', createdAt: t(0), updatedAt: at, ...fields });
const tomb = (id, store, at) => ({ id, store, deletedAt: at, createdAt: at, updatedAt: at });
const data = (over = {}) => ({ ...Object.fromEntries(STORES.map((s) => [s, []])), ...over });
const baseOf = (over) => Object.fromEntries(Object.entries(over).map(([s, list]) => [s, Object.fromEntries(list.map((r) => [r.id, r]))]));
const plan = (l, r, b = null) => planMerge(data(l), data(r), b && baseOf(b), { now: NOW });

describe('comparing copies', () => {
  it('canonical: the same data in any key order, undefined left out', () => {
    expect(canonical({ b: 1, a: [1, { d: undefined, c: 'x' }] })).toBe('{"a":[1,{"c":"x"}],"b":1}');
    expect(canonical({ a: 1, b: 2 })).toBe(canonical({ b: 2, a: 1 }));
    expect(canonical(undefined)).toBe('null');
    expect(canonical(null)).toBe('null');
    expect(canonical('x')).toBe('"x"');
    expect(canonical([])).toBe('[]');
  });
  it('dataKey: the same records in any order, any store missing', () => {
    const a = data({ people: [person('a'), person('b')] });
    expect(dataKey(a)).toBe(dataKey({ people: [person('b'), person('a')] }));
    expect(dataKey(a)).not.toBe(dataKey({ people: [person('a')] }));
    expect(dataKey({})).toBe(dataKey(data()));
  });
  it('dataKey: two records with the same id stay in the order they came', () => {
    const [one, two] = [person('a', { note: '1' }), person('a', { note: '2' })];
    expect(dataKey({ people: [one, two] })).toBe(canonical([[one, two], [], [], [], [], []]));
  });
  it('content leaves out the id and times', () => {
    expect(content(person('a', { note: 'x' }))).toEqual({ name: 'a', group: 'new', note: 'x' });
    expect(sameContent(person('a', {}, t(1)), person('a', {}, t(5)))).toBe(true);
    expect(sameContent(person('a'), person('a', { note: 'y' }))).toBe(false);
  });
});

describe('paths', () => {
  it('getPath reads a nested field, or undefined', () => {
    expect(getPath({ lists: { email: true } }, 'lists.email')).toBe(true);
    expect(getPath({ lists: null }, 'lists.email')).toBeUndefined();
    expect(getPath({}, 'a.b.c')).toBeUndefined();
  });
  it('setPath writes one, making the way', () => {
    const o = { a: 5 };
    setPath(o, 'a.b', 1);
    setPath(o, 'c.d.e', 2);
    setPath(o, 'f', 3);
    expect(o).toEqual({ a: { b: 1 }, c: { d: { e: 2 } }, f: 3 });
  });
  it('setPath with undefined deletes it', () => {
    const o = { a: { b: 1, c: 2 }, d: 4 };
    setPath(o, 'a.b', undefined);
    setPath(o, 'd', undefined);
    expect(o).toEqual({ a: { c: 2 } });
  });
});

describe('mergeFields', () => {
  const b = { id: 'a', name: 'Ana', note: '', group: 'new', lists: { email: false, mail: false }, next: { kind: 'hello', due: '2026-11-14', step: 0 } };
  it('takes the change from the side that made it', () => {
    expect(mergeFields(b, { ...b, note: 'x' }, b).merged.note).toBe('x');
    expect(mergeFields(b, b, { ...b, note: 'y' }).merged.note).toBe('y');
    expect(mergeFields(b, b, { ...b, note: 'y' }).clashes).toEqual([]);
  });
  it('keeps both changes made to different fields', () => {
    const { merged, clashes } = mergeFields(b, { ...b, note: 'x' }, { ...b, group: 'client' });
    expect(merged).toMatchObject({ note: 'x', group: 'client' });
    expect(clashes).toEqual([]);
  });
  it('a nested field at a time: the email list here, the mail list there', () => {
    const { merged, clashes } = mergeFields(b, { ...b, lists: { email: true, mail: false } }, { ...b, lists: { email: false, mail: true } });
    expect(merged.lists).toEqual({ email: true, mail: true });
    expect(clashes).toEqual([]);
  });
  it('the same field changed both ways clashes, keeping this side', () => {
    const r = mergeFields(b, { ...b, note: 'x' }, { ...b, note: 'y' });
    expect(r.merged.note).toBe('x');
    expect(r.clashes).toEqual(['note']);
    expect(mergeFields(b, { ...b, lists: { email: true, mail: false } }, { ...b, lists: { email: 'yes', mail: false } }).clashes).toEqual(['lists.email']);
  });
  it('a next move is taken whole: a new day here and a new kind there clash', () => {
    const r = mergeFields(b, { ...b, next: { ...b.next, due: '2026-11-15' } }, { ...b, next: { ...b.next, kind: 'checkin' } });
    expect(r.clashes).toEqual(['next']);
    expect(r.merged.next).toEqual({ kind: 'hello', due: '2026-11-15', step: 0 });
    expect(mergeFields(b, { ...b, draft: { kind: 'pitch' } }, { ...b, draft: { kind: 'followup' } }).clashes).toEqual(['draft']);
  });
  it('an answer to a pitch is taken whole too', () => {
    const pitch = { answer: 'waiting', on: '2026-11-14', before: { group: 'prospect', groupPicked: false, next: null } };
    const at = { ...b, pitch };
    const r = mergeFields(at, { ...at, pitch: { ...pitch, answer: 'yes' } }, { ...at, pitch: { ...pitch, on: '2026-11-15' } });
    expect(r.clashes).toEqual(['pitch']);
  });
  it('a new nested object on both sides with no base is merged within', () => {
    const r = mergeFields({ id: 'a' }, { id: 'a', lists: { email: true } }, { id: 'a', lists: { mail: true } });
    expect(r.merged.lists).toEqual({ email: true, mail: true });
  });
  it('an object against a plain value clashes', () => {
    expect(mergeFields(b, { ...b, lists: 'none' }, { ...b, lists: { email: true } }).clashes).toEqual(['lists']);
    expect(mergeFields({ ...b, lists: 'x' }, { ...b, lists: { email: true } }, { ...b, lists: { mail: true } }).clashes).toEqual(['lists']);
  });
  it('a field removed on one side is removed', () => {
    const { note, ...noNote } = b;
    expect('note' in mergeFields(b, noNote, b).merged).toBe(false);
    expect('note' in mergeFields(b, b, noNote).merged).toBe(false);
  });
  it('leaves out the id and times at the top, keeps nested ones', () => {
    const m = mergeFields(null, { id: 'a', createdAt: 1, updatedAt: 2, x: { updatedAt: 3 } }, { id: 'a', createdAt: 1, updatedAt: 9, x: { updatedAt: 3 } });
    expect(m.merged).toEqual({ x: { updatedAt: 3 } });
  });
});

describe('planMerge: no shared copy yet', () => {
  it('nothing to do when both sides are the same', () => {
    const r = plan({ people: [person('a')] }, { people: [person('a')] });
    expect(r.changed).toBe(false);
    expect(Object.keys(r)).toEqual(['puts', 'dels', 'changed']);
  });
  it('takes what is only in the file; leaves what is only here (it goes out)', () => {
    const r = plan({ people: [person('mine')] }, { people: [person('theirs')] });
    expect(r.puts.people).toEqual([person('theirs')]);
    expect(r.dels.people).toEqual([]);
    expect(r.changed).toBe(true);
  });
  it('the newer copy wins', () => {
    expect(plan({ people: [person('a', {}, t(1))] }, { people: [person('a', { note: 'n' }, t(2))] }).puts.people).toHaveLength(1);
    expect(plan({ people: [person('a', {}, t(3))] }, { people: [person('a', { note: 'n' }, t(2))] }).changed).toBe(false);
  });
  it('a deletion there after both copies deletes it here', () => {
    const r = plan({ moves: [person('m', {}, t(1))] }, { moves: [person('m', {}, t(2))], tombstones: [tomb('m', 'moves', t(3))] });
    expect(r.dels.moves).toEqual(['m']);
    expect(r.puts.moves).toEqual([]);
  });
  it("a newer copy there doesn't come in when deleted after it", () => {
    const r = plan({ messages: [person('thanks', {}, t(1)), person('hello', {}, t(1))], tombstones: [tomb('thanks', 'messages', t(4))] },
      { messages: [person('thanks', { text: 'x' }, t(2)), person('hello', { text: 'y' }, t(3))], tombstones: [tomb('hello', 'messages', t(2))] });
    expect(r.puts.messages.map((m) => m.id)).toEqual(['hello']);
    expect(r.dels.messages).toEqual([]);
  });
  it('only here and deleted there: deleted if after it, kept if changed since', () => {
    expect(plan({ moves: [person('m', {}, t(1))] }, { tombstones: [tomb('m', 'moves', t(2))] }).dels.moves).toEqual(['m']);
    expect(plan({ moves: [person('m', {}, t(3))] }, { tombstones: [tomb('m', 'moves', t(2))] }).dels.moves).toEqual([]);
  });
  it('only there and deleted here: comes back if changed after', () => {
    expect(plan({ tombstones: [tomb('m', 'moves', t(2))] }, { moves: [person('m', {}, t(3))] }).puts.moves).toHaveLength(1);
    expect(plan({ tombstones: [tomb('m', 'moves', t(2))] }, { moves: [person('m', {}, t(1))] }).puts.moves).toEqual([]);
  });
  it('only there, and deleted there after it: not taken', () => {
    expect(plan({}, { passed: [person('x', {}, t(1))], tombstones: [tomb('x', 'passed', t(2))] }).puts.passed).toEqual([]);
    expect(plan({}, { passed: [person('x', {}, t(3))], tombstones: [tomb('x', 'passed', t(2))] }).puts.passed).toHaveLength(1);
  });
});

describe('planMerge: from the last agreed copy', () => {
  const b = person('a', { note: '' }, t(1));
  it('changed there only: taken', () => {
    const r = plan({ people: [b] }, { people: [{ ...b, note: 'there', updatedAt: t(2) }] }, { people: [b] });
    expect(r.puts.people[0].note).toBe('there');
  });
  it('changed here only: nothing to take (it goes out)', () => {
    expect(plan({ people: [{ ...b, note: 'here', updatedAt: t(2) }] }, { people: [b] }, { people: [b] }).changed).toBe(false);
  });
  it('only the time differs: the newer time is taken', () => {
    expect(plan({ people: [b] }, { people: [{ ...b, updatedAt: t(5) }] }, { people: [b] }).puts.people[0].updatedAt).toBe(t(5));
    expect(plan({ people: [{ ...b, updatedAt: t(5) }] }, { people: [b] }, { people: [b] }).changed).toBe(false);
  });
  it('the same change on both: the newer copy', () => {
    const here = { ...b, note: 'same', updatedAt: t(2) };
    const there = { ...b, note: 'same', updatedAt: t(3) };
    expect(plan({ people: [here] }, { people: [there] }, { people: [b] }).puts.people).toEqual([there]);
    expect(plan({ people: [there] }, { people: [here] }, { people: [b] }).changed).toBe(false);
  });
  it('different fields on both: combined, out as the newest copy', () => {
    const r = plan({ people: [{ ...b, note: 'here', updatedAt: t(2) }] }, { people: [{ ...b, group: 'client', updatedAt: t(3) }] }, { people: [b] });
    expect(r.puts.people).toEqual([{ ...b, note: 'here', group: 'client', createdAt: t(0), updatedAt: NOW }]);
  });
  it('a record with no day it was added here takes the one there', () => {
    const { createdAt, ...mine } = { ...b, note: 'here', updatedAt: t(2) };
    expect(plan({ people: [mine] }, { people: [{ ...b, group: 'client' }] }, { people: [b] }).puts.people[0].createdAt).toBe(t(0));
  });
  it('a clash in the day of the last move takes the newer side', () => {
    const r = plan({ people: [{ ...b, lastMove: '2026-11-10', note: 'x', updatedAt: t(4) }] }, { people: [{ ...b, lastMove: '2026-11-12', updatedAt: t(3) }] }, { people: [b] });
    expect(r.puts.people[0]).toMatchObject({ lastMove: '2026-11-10', note: 'x', updatedAt: NOW });
    const r2 = plan({ people: [{ ...b, lastMove: '2026-11-10', updatedAt: t(2) }] }, { people: [{ ...b, lastMove: '2026-11-12', note: 'y', updatedAt: t(3) }] }, { people: [b] });
    expect(r2.puts.people[0]).toMatchObject({ lastMove: '2026-11-12', note: 'y' });
  });
  // Starky, 22 Dec: "changes overriden by the most recent ones if they
  // overlap" (Rounds used to ask which to keep).
  it('the same field changed both ways: the most recent one wins, whichever side it is on', () => {
    const early = { ...b, note: 'early', updatedAt: t(2) };
    const late = { ...b, note: 'late', updatedAt: t(3) };
    expect(plan({ people: [early] }, { people: [late] }, { people: [b] }).puts.people).toEqual([{ ...b, note: 'late', updatedAt: NOW }]);
    expect(plan({ people: [late] }, { people: [early] }, { people: [b] }).puts.people).toEqual([{ ...b, note: 'late', updatedAt: NOW }]);
  });
  it('what only one side changed is kept beside the clash the other side won', () => {
    const mine = { ...b, note: 'mine', group: 'client', updatedAt: t(2) };
    const theirs = { ...b, note: 'theirs', where: 'Gala', updatedAt: t(3) };
    expect(plan({ people: [mine] }, { people: [theirs] }, { people: [b] }).puts.people[0]).toMatchObject({ note: 'theirs', group: 'client', where: 'Gala' });
  });
  it('changed at the very same moment, or with no times: this side stays', () => {
    const at = (note, updatedAt) => ({ ...b, note, updatedAt });
    expect(plan({ people: [at('mine', t(2))] }, { people: [at('theirs', t(2))] }, { people: [b] }).puts.people[0].note).toBe('mine');
    expect(plan({ people: [at('mine')] }, { people: [at('theirs')] }, { people: [b] }).puts.people[0].note).toBe('mine');
  });
  it('a clash inside a field with parts: only the part that clashed goes to the newer side', () => {
    const base = { ...b, lists: { email: false, mail: false, sms: false } };
    const mine = { ...base, lists: { email: 'mine', mail: true, sms: false }, updatedAt: t(2) };
    const theirs = { ...base, lists: { email: 'theirs', mail: false, sms: true }, updatedAt: t(3) };
    expect(plan({ people: [mine] }, { people: [theirs] }, { people: [base] }).puts.people[0].lists).toEqual({ email: 'theirs', mail: true, sms: true });
  });
  it('a field the newer side cleared stays cleared', () => {
    const had = { ...b, email: 'a@b.c' };
    const { email, ...cleared } = had;
    const r = plan({ people: [{ ...had, email: 'new@b.c', updatedAt: t(2) }] }, { people: [{ ...cleared, updatedAt: t(3) }] }, { people: [had] });
    expect('email' in r.puts.people[0]).toBe(false);
  });
  it('deleted there, untouched here: deleted here', () => {
    expect(plan({ moves: [b] }, { tombstones: [tomb('a', 'moves', t(2))] }, { moves: [b] }).dels.moves).toEqual(['a']);
  });
  it('deleted on one side and the same as agreed on the other goes, whatever the clocks say', () => {
    const late = { ...b, updatedAt: t(9) };
    expect(plan({ moves: [late] }, { tombstones: [tomb('a', 'moves', t(2))] }, { moves: [b] }).dels.moves).toEqual(['a']);
    expect(plan({ tombstones: [tomb('a', 'moves', t(2))] }, { moves: [late] }, { moves: [b] }).puts.moves).toEqual([]);
  });
  it('deleted there, changed here: whichever was last', () => {
    const file = { tombstones: [tomb('a', 'moves', t(3))] };
    expect(plan({ moves: [{ ...b, note: 'x', updatedAt: t(2) }] }, file, { moves: [b] }).dels.moves).toEqual(['a']);
    expect(plan({ moves: [{ ...b, note: 'x', updatedAt: t(4) }] }, file, { moves: [b] }).dels.moves).toEqual([]);
  });
  it('deleted here, untouched there: stays deleted', () => {
    expect(plan({ tombstones: [tomb('a', 'moves', t(2))] }, { moves: [b] }, { moves: [b] }).changed).toBe(false);
  });
  it('deleted here, changed there: whichever was last', () => {
    const here = { tombstones: [tomb('a', 'messages', t(3))] };
    const there = (h) => ({ messages: [{ ...b, note: 'x', updatedAt: t(h) }] });
    expect(plan(here, there(4), { messages: [b] }).puts.messages).toEqual(there(4).messages);
    expect(plan(here, there(2), { messages: [b] }).puts.messages).toEqual([]);
  });
});

describe('planMerge: deletions', () => {
  it("takes the file's deletions it doesn't have, or has an older one of", () => {
    const r = plan({ tombstones: [tomb('x', 'moves', t(1)), tomb('y', 'moves', t(5))] },
      { tombstones: [tomb('x', 'moves', t(2)), tomb('y', 'moves', t(3)), tomb('z', 'moves', t(1)), { id: 'w', store: 'moves' }] });
    expect(r.puts.tombstones.map((x) => x.id)).toEqual(['x', 'z', 'w']);
  });
  it('a deletion with no time gives way to one that has one, and to a record changed at a known time', () => {
    const undated = { id: 'm', store: 'moves' };
    expect(plan({ tombstones: [undated] }, { tombstones: [tomb('m', 'moves', t(1))] }).puts.tombstones).toEqual([tomb('m', 'moves', t(1))]);
    expect(plan({ tombstones: [undated] }, { moves: [person('m')] }).puts.moves).toEqual([person('m')]);
    expect(plan({ tombstones: [tomb('m', 'moves', t(1))] }, { tombstones: [undated] }).changed).toBe(false);
    const { updatedAt, ...noTime } = person('m');
    expect(plan({ tombstones: [undated] }, { moves: [noTime] }).puts.moves).toEqual([]);
  });
  it('the same deletion on both: nothing to do', () => {
    expect(plan({ tombstones: [tomb('x', 'moves', t(1))] }, { tombstones: [tomb('x', 'moves', t(1))] }).changed).toBe(false);
  });
  it('a missing store counts as empty; the default time is now', () => {
    const r = planMerge({ people: [person('a')] }, { people: [person('a', { note: 'n' }, t(2))], moves: [person('m')] }, null);
    expect(r.puts.moves).toHaveLength(1);
    expect(r.puts.people).toHaveLength(1);
    const b = person('a');
    const r2 = planMerge({ people: [{ ...b, note: 'x' }] }, { people: [{ ...b, group: 'client' }] }, { people: { a: b } });
    expect(r2.puts.people[0].updatedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  });
});

describe('fileData and nextBase', () => {
  it("the file gets this phone's data in id order, every store there", () => {
    const out = fileData({ people: [person('b'), person('a')], tombstones: [tomb('m', 'moves', t(2))] });
    expect(out.people.map((p) => p.id)).toEqual(['a', 'b']);
    expect(out.tombstones).toEqual([tomb('m', 'moves', t(2))]);
    expect(Object.keys(out)).toEqual(STORES);
    expect(out.moves).toEqual([]);
  });
  it('leaves the lists it was given as they were', () => {
    const people = [person('b'), person('a')];
    fileData({ people });
    expect(people.map((p) => p.id)).toEqual(['b', 'a']);
  });
  it('the new agreed copy is what was written, by id, deletions left out', () => {
    const nb = nextBase({ people: [person('a'), person('b')], tombstones: [tomb('m', 'moves', t(2))] });
    expect(Object.keys(nb)).toEqual(['people', 'moves', 'messages', 'settings', 'passed']);
    expect(nb.people).toEqual({ a: person('a'), b: person('b') });
    expect(nb.moves).toEqual({});
    expect(nextBase({}).people).toEqual({});
  });
});
