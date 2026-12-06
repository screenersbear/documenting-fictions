// rounds/data/event-asks.js: Met anyone new? after an event.
import { describe, it, expect } from 'vitest';
import { eventAsks, noteAdded, noteDone, askWords, eventName, ASK_DAYS } from '../../../rounds/data/event-asks.js';

const today = '2026-12-06';
const ev = (o) => ({ id: 'e1', category: 'event', title: 'Gallery opening', status: 'captured', date: '2026-12-05', ...o });

describe('eventAsks', () => {
  it('asks about an event shot yesterday', () => {
    expect(eventAsks([ev()], {}, today)).toEqual([{ shootId: 'e1', name: 'Gallery opening', date: '2026-12-05', added: 0 }]);
  });
  it("counts a day gone by as shot, even when The Eye wasn't moved on", () => {
    expect(eventAsks([ev({ status: 'waiting_to_shoot' }), ev({ id: 'e2', status: 'planning' })], {}, today).map((x) => x.shootId)).toEqual(['e1', 'e2']);
  });
  it("today: only once it's captured", () => {
    expect(eventAsks([ev({ date: today, status: 'waiting_to_shoot' })], {}, today)).toEqual([]);
    expect(eventAsks([ev({ date: today, status: 'captured' })], {}, today)).toHaveLength(1);
  });
  it('never an event still ahead, even marked captured', () => {
    expect(eventAsks([ev({ date: '2026-12-07' })], {}, today)).toEqual([]);
  });
  it('not postponed, canceled or prospect events', () => {
    expect(eventAsks(['rescheduled', 'canceled', 'prospect'].map((status, i) => ev({ id: `x${i}`, status })), {}, today)).toEqual([]);
  });
  it('only events', () => {
    expect(eventAsks([ev({ category: 'editorial' }), ev({ category: undefined })], {}, today)).toEqual([]);
  });
  it('for two weeks, across a month', () => {
    expect(ASK_DAYS).toBe(14);
    expect(eventAsks([ev({ date: '2026-11-22' })], {}, today)).toHaveLength(1);
    expect(eventAsks([ev({ date: '2026-11-21' })], {}, today)).toEqual([]);
    expect(eventAsks([ev({ date: '2026-11-30' })], {}, '2026-12-01')).toHaveLength(1);
  });
  it('not once done; keeps the count of who was added', () => {
    expect(eventAsks([ev()], { e1: { done: true, added: 2 } }, today)).toEqual([]);
    expect(eventAsks([ev()], { e1: { added: 2 } }, today)[0].added).toBe(2);
  });
  it('newest first', () => {
    const list = eventAsks([ev({ id: 'a', date: '2026-12-01' }), ev({ id: 'b', date: '2026-12-04' }), ev({ id: 'c', date: '2026-12-04' })], {}, today);
    expect(list.map((x) => x.shootId)).toEqual(['b', 'c', 'a']);
  });
  it('bad input', () => {
    expect(eventAsks(null, {}, today)).toEqual([]);
    expect(eventAsks([null, ev({ id: '' }), ev({ date: '2026-13-01' }), ev({ date: undefined })], null, today)).toEqual([]);
    expect(eventAsks([ev()], 'x', today)).toHaveLength(1);
    expect(eventAsks([ev()], {}, 'yesterday')).toEqual([]);
    expect(eventAsks([ev()], { e1: { added: 'many' } }, today)[0].added).toBe(0);
    expect(eventAsks([ev()], { e1: { added: -3 } }, today)[0].added).toBe(0);
  });
});

describe('eventName', () => {
  it('the title, else the first talent, else "the event"', () => {
    expect(eventName({ title: ' Launch ' })).toBe('Launch');
    expect(eventName({ title: '', talents: [{ name: '' }, { name: 'Dana' }] })).toBe('Dana');
    expect(eventName({})).toBe('the event');
    expect(eventName(null)).toBe('the event');
    expect(eventName({ title: 5, talents: [null] })).toBe('the event');
  });
});

describe('noteAdded and noteDone', () => {
  it('counts each one added', () => {
    const one = noteAdded({}, 'e1');
    expect(one).toEqual({ e1: { added: 1, done: false } });
    expect(noteAdded(one, 'e1')).toEqual({ e1: { added: 2, done: false } });
  });
  it('done keeps the count, and leaves other events alone', () => {
    const notes = { e1: { added: 2, done: false }, e2: { added: 1, done: false } };
    expect(noteDone(notes, 'e1')).toEqual({ e1: { added: 2, done: true }, e2: { added: 1, done: false } });
    expect(notes.e1.done).toBe(false);
  });
  it('from nothing, or bad input', () => {
    expect(noteDone(null, 'e1')).toEqual({ e1: { added: 0, done: true } });
    expect(noteAdded('x', 'e1')).toEqual({ e1: { added: 1, done: false } });
    expect(noteAdded({ e1: { added: 'x', done: true } }, 'e1')).toEqual({ e1: { added: 1, done: true } });
  });
});

describe('askWords', () => {
  it('before anyone is added', () => {
    expect(askWords({ name: 'Gallery opening', added: 0 })).toEqual({
      title: 'Met anyone new at Gallery opening?', line: 'Add the people you met there, one at a time.', main: 'Add a person', where: 'Met at Gallery opening',
    });
  });
  it('after one, and after more', () => {
    expect(askWords({ name: 'X', added: 1 }).line).toBe('1 person added so far. Anyone else?');
    expect(askWords({ name: 'X', added: 3 }).line).toBe('3 people added so far. Anyone else?');
    expect(askWords({ name: 'X', added: 3 }).main).toBe('Add another');
  });
});
