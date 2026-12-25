// rounds/data/asks.js: what the other notebooks ask Rounds to do (round 2,
// thanks): The Eye's SHE WROTE FIRST and its selects reminder (a moment),
// and, from before 16 Nov, the person page's ADD A NOTE, a row changed and a
// note deleted. Rounds does each once, with its own functions.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadDFData } from '../shared/_env.mjs';
import { askResult } from '../../../rounds/data/asks.js';
import { answerYes, answerNotNow } from '../../../rounds/data/shoot-yes.js';
import { markDone } from '../../../rounds/data/person.js';

const T = '2026-11-15';
const ids = () => { let n = 0; return () => `id${++n}`; };
const person = (id, o) => ({ id, name: 'Lindsey Tran', group: 'new', added: '2026-11-01', letGo: false, shoots: ['s1'], lastMove: '', next: { kind: 'thanks', due: T, step: 0 }, ...o });
const note = { id: 'n1', at: 1, personId: 'p', kind: 'note', day: '2026-11-02', how: 'call', note: 'Booked.' };
const moveLine = { id: 'm1', at: 1, personId: 'p', kind: 'thanks', day: '2026-11-15', how: 'text', said: 'Thank you!' };

describe('askResult', () => {
  const none = { person: null, put: null, drop: '' };
  it('done: the move done with its note, as Rounds does it', () => {
    const p = person('p');
    const r = askResult({ do: 'done', personId: 'p', kind: 'thanks', note: 'Lindsey reached out first.' }, [p], [], T, ids(), 7);
    const { person: after, log } = markDone(p, T);
    expect(r).toEqual({ person: after, put: { id: 'id1', at: 7, ...log, note: 'Lindsey reached out first.' }, drop: '' });
  });
  it('done: nothing once the move is done already, changed, or the person let go or gone', () => {
    const none = { person: null, put: null, drop: '' };
    expect(askResult({ do: 'done', personId: 'p', kind: 'thanks' }, [person('p', { next: { kind: 'checkin', due: T, step: 0 } })], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'done', personId: 'p', kind: 'thanks' }, [person('p', { next: null })], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'done', personId: 'p', kind: 'thanks' }, [person('p', { letGo: true })], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'done', personId: 'q', kind: 'thanks' }, [person('p')], [], T, ids(), 1)).toEqual(none);
  });
  it('note: a line of its own, on its day (or today)', () => {
    expect(askResult({ do: 'note', personId: 'p', day: '2026-11-02', how: 'call', note: 'Booked.' }, [person('p')], [], T, ids(), 3).put)
      .toEqual({ id: 'id1', at: 3, personId: 'p', kind: 'note', day: '2026-11-02', how: 'call', note: 'Booked.' });
    expect(askResult({ do: 'note', personId: 'p', note: 'Hi' }, [person('p')], [], T, ids(), 3).put.day).toBe(T);
    expect(askResult({ do: 'note', personId: 'p', how: 'text' }, [person('p')], [], T, ids(), 3).put.how).toBe('text');
  });
  it('note: nothing with no words and no what, or no such person', () => {
    expect(askResult({ do: 'note', personId: 'p', note: '' }, [person('p')], [], T, ids(), 3).put).toBeNull();
    expect(askResult({ do: 'note', personId: 'x', note: 'Hi' }, [person('p')], [], T, ids(), 3).put).toBeNull();
  });
  it('moment: a line of its own (The Eye\'s selects reminder), moving their Check in out from that day', () => {
    const p = person('p', { group: 'regular', lastMove: '2026-10-01', next: { kind: 'checkin', due: '2026-11-20', step: 0 } });
    const r = askResult({ do: 'moment', personId: 'p', day: T, what: 'instagram', keeps: true, note: 'Any picks yet?' }, [p], [], T, ids(), 4);
    expect(r.put).toEqual({ id: 'id1', at: 4, personId: 'p', kind: 'moment', day: T, what: 'instagram', keeps: true, note: 'Any picks yet?', wasLast: '2026-10-01', moved: { from: '2026-11-20', to: '2026-12-27' } });
    expect(r.person).toEqual({ ...p, lastMove: T, next: { kind: 'checkin', due: '2026-12-27', step: 0 } });
    expect(r.drop).toBe('');
  });
  it('moment: on today with no day; one that doesn\'t count changes no one; nothing for no such person', () => {
    const p = person('p');
    const r = askResult({ do: 'moment', personId: 'p', what: 'text', keeps: false }, [p], [], T, ids(), 4);
    expect(r).toEqual({ person: null, put: { id: 'id1', at: 4, personId: 'p', kind: 'moment', day: T, what: 'text', keeps: false }, drop: '' });
    expect(askResult({ do: 'moment', personId: 'x', what: 'text' }, [p], [], T, ids(), 4)).toEqual({ person: null, put: null, drop: '' });
  });
  it('edit: a move keeps what you said, takes the new how and note', () => {
    expect(askResult({ do: 'edit', lineId: 'm1', how: 'person', note: 'Over coffee' }, [], [moveLine], T, ids(), 1).put)
      .toEqual({ ...moveLine, how: 'person', note: 'Over coffee' });
    expect(askResult({ do: 'edit', lineId: 'm1', how: 'call', note: '' }, [], [moveLine], T, ids(), 1).put).toEqual({ id: 'm1', at: 1, personId: 'p', kind: 'thanks', day: '2026-11-15', said: 'Thank you!' });
  });
  it('edit: a note takes a note\'s hows; nothing for a line that\'s gone', () => {
    expect(askResult({ do: 'edit', lineId: 'n1', how: 'email', note: 'Wrote.' }, [], [note], T, ids(), 1).put).toEqual({ ...note, how: 'email', note: 'Wrote.' });
    // The Eye's selects reminder on Instagram keeps its how when the note's changed.
    expect(askResult({ do: 'edit', lineId: 'n1', how: 'instagram', note: 'Sent.' }, [], [note], T, ids(), 1).put).toEqual({ ...note, how: 'instagram', note: 'Sent.' });
    expect(askResult({ do: 'edit', lineId: 'zz', how: 'email' }, [], [note], T, ids(), 1).put).toBeNull();
  });
  it('drop: only a note on its own', () => {
    expect(askResult({ do: 'drop', lineId: 'n1' }, [], [note, moveLine], T, ids(), 1).drop).toBe('n1');
    expect(askResult({ do: 'drop', lineId: 'm1' }, [], [note, moveLine], T, ids(), 1).drop).toBe('');
    expect(askResult({ do: 'drop', lineId: 'zz' }, [], [note], T, ids(), 1).drop).toBe('');
  });
  it('add: from an idea in Ref, a dream person gets a page with no move, and a line on the Dream list', () => {
    const ask = { do: 'add', from: 'ref', personId: 'n', name: ' Mia Wong ', handle: 'mia', dreamId: 'dr-1' };
    const r = askResult(ask, [person('p')], [], T, ids(), 1);
    expect(r.person).toMatchObject({ id: 'n', name: 'Mia Wong', instagram: 'mia', where: 'From an idea in Ref', source: 'ref', group: 'new', next: null });
    expect(r.dream).toEqual({ id: 'dr-1', name: 'Mia Wong', kind: 'person', why: '', idea: '', personId: 'n' });
    // Not a dream person: a page, with a first move as anyone new has.
    const plain = askResult({ ...ask, dreamId: undefined }, [], [], T, ids(), 1);
    expect(plain.person.next).toBeTruthy();
    expect(plain.dream).toBeUndefined();
  });
  it('add: a dream person Rounds has already is tied to the one it has; nothing with no name or id', () => {
    const has = person('p', { name: ' Lindsey Tran ', instagram: 'lt', note: 'Hair' });
    const r = askResult({ do: 'add', from: 'ref', personId: 'n', name: 'lindsey tran', dreamId: 'dr-1' }, [has], [], T, ids(), 1);
    expect(r.person).toBeNull();
    expect(r.dream.personId).toBe('p');
    expect(askResult({ do: 'add', from: 'ref', personId: 'n', name: 'Lindsey Tran', dreamId: 'dr-1' }, [person('p', { letGo: true })], [], T, ids(), 1).dream.personId).toBe('n');
    expect(askResult({ do: 'add', personId: 'n', name: ' ', dreamId: 'dr-1' }, [has], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'add', personId: 'n', name: 7, dreamId: 'dr-1' }, [has], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'add', name: 'Mia', dreamId: 'dr-1' }, [has], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'add', personId: 'n', name: 'Mia', dreamId: 5 }, [], [], T, ids(), 1).dream).toBeUndefined();
  });
  it("add: someone met, from the shelf's quick add, new in Rounds", () => {
    const r = askResult({ do: 'add', personId: 'n', name: ' Noor Ali ', handle: '@noor.ali', roles: ['Actor', ' Model ', '', 3], met: '2026-11-14' }, [person('p')], [], T, ids(), 1);
    expect(r.photo).toBe(true);
    expect(r.put).toBeNull();
    expect(r.person).toMatchObject({ id: 'n', name: 'Noor Ali', instagram: 'noor.ali', note: 'Actor, Model', where: 'Met 14 Nov', group: 'new', source: 'shelf', added: T });
    expect(askResult({ do: 'add', personId: 'n', name: 'Noor' }, [], [], T, ids(), 1).person).toMatchObject({ where: 'Met 15 Nov', note: '', instagram: '' });
  });
  it('add: someone Rounds has by that name gets only what was missing', () => {
    const has = person('p', { name: 'Lindsey Tran', instagram: '', note: '' });
    const r = askResult({ do: 'add', personId: 'n', name: 'lindsey tran', handle: 'lt', roles: ['Hair'] }, [has], [], T, ids(), 1);
    expect(r.person).toMatchObject({ id: 'p', instagram: 'lt', note: 'Hair' });
    expect(r.photo).toBe(false);
    const full = person('p', { instagram: 'mine', note: 'Kept' });
    expect(askResult({ do: 'add', personId: 'n', name: 'Lindsey Tran', handle: 'lt', roles: ['Hair'] }, [full], [], T, ids(), 1)).toEqual(none);
    const gone = person('p', { letGo: true });
    expect(askResult({ do: 'add', personId: 'n', name: 'Lindsey Tran' }, [gone], [], T, ids(), 1).person.id).toBe('n');
  });
  it('add: nothing with no name, no id, or taken already', () => {
    expect(askResult({ do: 'add', personId: 'n', name: '  ' }, [], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'add', name: 'Noor' }, [], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'add', personId: 'p', name: 'Noor' }, [person('p')], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'add', personId: 'n', name: 7 }, [], [], T, ids(), 1)).toEqual(none);
  });
  it("shoot-off: a yes whose shoot is canceled in Ref is taken back; shoot-on gives it back, on its day", () => {
    const p = person('p');
    const yes = answerYes(p, '2026-11-10');
    const off = askResult({ do: 'shoot-off', personId: 'p' }, [yes], [], T, ids(), 1);
    expect(off).toEqual({ ...none, person: answerNotNow(yes, T) });
    expect(off.person.next).toEqual(p.next);
    const on = askResult({ do: 'shoot-on', personId: 'p', day: '2026-11-10' }, [off.person], [], T, ids(), 1);
    expect(on.person.pitch).toMatchObject({ answer: 'yes', on: '2026-11-10' });
    expect(on.person.next).toMatchObject({ kind: 'yes', due: T });
  });
  it('shoot-off and shoot-on: nothing when it is so already, or for no such person', () => {
    const yes = answerYes(person('p'), T);
    expect(askResult({ do: 'shoot-off', personId: 'p' }, [person('p')], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'shoot-on', personId: 'p', day: T }, [yes], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'shoot-off', personId: 'x' }, [yes], [], T, ids(), 1)).toEqual(none);
    expect(askResult({ do: 'shoot-on', personId: 'p' }, [person('p', { letGo: true })], [], T, ids(), 1)).toEqual(none);
  });
  it('anything else, or no ask at all: nothing', () => {
    const none = { person: null, put: null, drop: '' };
    expect(askResult({ do: 'fly' }, [], [], T, ids(), 1)).toEqual(none);
    expect(askResult(null, [], [], T, ids(), 1)).toEqual(none);
    expect(askResult('x', [], [], T, ids(), 1)).toEqual(none);
  });
});

describe('takeAsks', () => {
  let D; let db; let A;
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 15, 10, 0, 0));
    D = await loadDFData();
    db = await import('../../../rounds/data/db.js');
    A = await import('../../../rounds/data/asks.js?' + Math.random());
  });
  afterEach(() => { vi.useRealTimers(); });
  const strip = ({ createdAt, updatedAt, ...rest }) => rest;

  it('does each ask waiting once, in order, and marks it taken', async () => {
    await db.savePeople([person('p'), person('other')]);
    await db.logMove(note);
    let s = 0;
    const later = () => vi.setSystemTime(new Date(2026, 10, 15, 10, 0, ++s)); // asks come a moment apart
    await D.askRounds('the-eye', { do: 'done', personId: 'p', kind: 'thanks', note: 'Lindsey reached out first.' }); later();
    await D.askRounds('shelf', { do: 'note', personId: 'p', day: T, how: 'text', note: 'Sent the selects.' }); later();
    await D.askRounds('shelf', { do: 'drop', personId: 'p', lineId: 'n1' }); later();
    await D.askRounds('shelf', { do: 'done', personId: 'p', kind: 'thanks' }); // done already by then
    expect(await A.takeAsks()).toBe(3);
    expect((await db.getPerson('p')).next.kind).toBe('checkin');
    expect((await db.getPerson('other')).next.kind).toBe('thanks');
    const lines = (await db.listMoves()).map(({ id, at, ...l }) => l);
    expect(lines).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'thanks', day: T, note: 'Lindsey reached out first.' }),
      expect.objectContaining({ kind: 'note', day: T, how: 'text', note: 'Sent the selects.' }),
    ]));
    expect(lines).toHaveLength(2);
    expect(await D.roundsAsks('p')).toEqual([]);
    expect(await A.takeAsks()).toBe(0);
  });
  it('an edit after a note, in one go', async () => {
    await db.savePeople([person('p')]);
    await db.logMove(note);
    await D.askRounds('shelf', { do: 'edit', personId: 'p', lineId: 'n1', how: 'person', note: 'Coffee.' });
    expect(await A.takeAsks()).toBe(1);
    expect(strip((await db.listMoves())[0])).toMatchObject({ id: 'n1', how: 'person', note: 'Coffee.' });
  });
  it('someone met comes in with the photo taken for them', async () => {
    await db.savePeople([person('p')]);
    await D.saveLink({ fromApp: 'shelf', fromId: '', toApp: 'rounds', toId: 'n', type: 'rounds-ask', ask: { do: 'add', personId: 'n', name: 'Noor', roles: ['Actor'] } }, [{ type: 'image/png', bytes: new Uint8Array([1, 2, 3]).buffer }]);
    await D.askRounds('shelf', { do: 'add', personId: 'm', name: 'Mo' });
    expect(await A.takeAsks()).toBe(2);
    expect(await db.getPerson('n')).toMatchObject({ name: 'Noor', note: 'Actor', group: 'new' });
    expect(await db.getPhoto('n')).toBeTruthy();
    expect(await db.getPerson('m')).toMatchObject({ name: 'Mo' });
    expect(await db.getPhoto('m')).toBeFalsy();
  });
  it('takes a photo kept on its own too, and adds them without one that cannot be read', async () => {
    await D.saveLink({ fromApp: 'shelf', fromId: '', toApp: 'rounds', toId: 'n', type: 'rounds-ask', ask: { do: 'add', personId: 'n', name: 'Noor' } }, { bytes: new Uint8Array([4]).buffer });
    expect(await A.takeAsks()).toBe(1);
    expect(await db.getPhoto('n')).toBeTruthy();
    await D.saveLink({ fromApp: 'shelf', fromId: '', toApp: 'rounds', toId: 'o', type: 'rounds-ask', ask: { do: 'add', personId: 'o', name: 'Omar' } }, [{ bytes: new Uint8Array([5]).buffer }]);
    vi.spyOn(D, 'linkPictures').mockRejectedValue(new Error('storage refused'));
    expect(await A.takeAsks()).toBe(1);
    expect(await db.getPerson('o')).toMatchObject({ name: 'Omar' });
    expect(await db.getPhoto('o')).toBeFalsy();
  });
  it('a dream person from Ref: a page, and on top of the Dream list, for Ref to read too', async () => {
    const { getDream, saveDream } = await import('../../../rounds/data/dream-store.js');
    await saveDream([{ id: 'd1', name: 'Maya Lin' }]);
    await db.savePeople([person('p')]);
    await D.askRounds('ref', { do: 'add', from: 'ref', personId: 'n', name: 'Mia Wong', dreamId: 'dr-1' });
    expect(await A.takeAsks()).toBe(1);
    expect(await db.getPerson('n')).toMatchObject({ name: 'Mia Wong', next: null });
    expect((await getDream()).map((e) => [e.id, e.personId])).toEqual([['dr-1', 'n'], ['d1', '']]);
    expect(JSON.parse(localStorage.getItem('df-dream')).map((e) => e.name)).toEqual(['Mia Wong', 'Maya Lin']);
    // Someone Rounds has already, with nothing to fill in: only the list changes, and it still counts.
    await D.askRounds('ref', { do: 'add', from: 'ref', personId: 'z', name: 'Lindsey Tran', dreamId: 'dr-2' });
    expect(await A.takeAsks()).toBe(1);
    expect((await getDream())[0]).toMatchObject({ id: 'dr-2', personId: 'p' });
    expect(await db.getPerson('z')).toBeFalsy();
  });
  it('nothing outside the suite\'s shared files, or with nothing waiting', async () => {
    expect(await A.takeAsks()).toBe(0);
    const keep = window.DFData;
    delete window.DFData;
    expect(await A.takeAsks()).toBe(0);
    window.DFData = keep;
  });
});
