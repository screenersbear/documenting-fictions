// ref/data/shoot-off.js: shoots postponed or canceled, in Incoming and as The Eye says (Starky, 24 Dec).
import { describe, it, expect } from 'vitest';
import { offOf, calledOff, backOn, offAsks, offLine, askFor, shootOff, shootFlag } from '../../../ref/data/shoot-off.js';

const AT = '2026-12-24T15:00:00.000Z';
const yes = { id: 'l1', type: 'new-client', fromApp: 'rounds', fromId: 'p1', toApp: 'ref', toId: '', name: 'Dana Ortiz', said: '2026-12-07', createdAt: '2026-12-07T15:00:00.000Z' };

describe('offOf', () => {
  it('is how it was called off', () => {
    expect(offOf({ off: 'postponed' })).toBe('postponed');
    expect(offOf({ off: 'canceled' })).toBe('canceled');
  });
  it('is nothing for a shoot that is on, no link, or a word it does not know', () => {
    for (const l of [yes, null, undefined, {}, { off: 'later' }, { off: 'toString' }]) expect(offOf(l)).toBe('');
  });
});

describe('calledOff', () => {
  it('keeps the link, how and when, and tucks it away', () => {
    expect(calledOff(yes, 'postponed', AT)).toEqual({ ...yes, off: 'postponed', offAt: AT, tuckedAt: AT });
  });
  it('keeps when it was tucked away before', () => {
    expect(calledOff({ ...yes, tuckedAt: '2026-12-08' }, 'canceled', AT).tuckedAt).toBe('2026-12-08');
  });
  it('takes a postponed one on to canceled', () => {
    expect(calledOff(calledOff(yes, 'postponed', '2026-12-20'), 'canceled', AT)).toEqual({ ...yes, off: 'canceled', offAt: AT, tuckedAt: '2026-12-20' });
  });
});

describe('backOn', () => {
  it('is the link as it first came, a slip again', () => {
    expect(backOn(calledOff(yes, 'canceled', AT))).toEqual(yes);
  });
  it('leaves the one given alone, and one never called off as it is', () => {
    const off = calledOff(yes, 'canceled', AT);
    backOn(off);
    expect(off.off).toBe('canceled');
    expect(backOn(yes)).toEqual(yes);
    expect(backOn({})).toEqual({});
  });
});

describe('offAsks', () => {
  const off = (id, how, offAt, more) => ({ ...yes, id, off: how, offAt, ...more });
  it('splits them, the latest called off first', () => {
    const r = offAsks([off('a', 'postponed', '2026-12-01'), off('b', 'canceled', '2026-12-02'), off('c', 'postponed', '2026-12-03'), off('d', 'canceled', '2026-12-04')]);
    expect(r.postponed.map((l) => l.id)).toEqual(['c', 'a']);
    expect(r.canceled.map((l) => l.id)).toEqual(['d', 'b']);
  });
  it('leaves out the ones that are on, started, or not a yes to Ref', () => {
    expect(offAsks([yes, null, off('a', 'canceled', AT, { toId: 'b1' }), off('b', 'canceled', AT, { type: 'moodboard' }), off('c', 'canceled', AT, { toApp: 'rounds' })])).toEqual({ postponed: [], canceled: [] });
  });
  it('puts one with no day last, and is empty for nothing', () => {
    expect(offAsks([off('a', 'canceled'), off('b', 'canceled', AT)]).canceled.map((l) => l.id)).toEqual(['b', 'a']);
    expect(offAsks([off('b', 'canceled', AT), off('a', 'canceled')]).canceled.map((l) => l.id)).toEqual(['b', 'a']);
    for (const v of [undefined, [], 'links', { length: 2 }]) expect(offAsks(v)).toEqual({ postponed: [], canceled: [] });
  });
});

describe('offLine', () => {
  it('says how and the day', () => {
    expect(offLine({ off: 'postponed', offAt: AT })).toBe('Postponed 24 Dec');
    expect(offLine({ off: 'canceled', offAt: AT })).toBe('Canceled 24 Dec');
  });
  it('says just how with no day', () => {
    expect(offLine({ off: 'canceled' })).toBe('Canceled');
  });
  it('is nothing for a shoot that is on, or no link', () => {
    expect(offLine(yes)).toBe('');
    expect(offLine(null)).toBe('');
  });
});

describe('askFor', () => {
  it('canceling takes the yes back in Rounds', () => {
    expect(askFor(yes, 'canceled')).toEqual({ do: 'shoot-off', personId: 'p1' });
    expect(askFor({ ...yes, off: 'postponed' }, 'canceled')).toEqual({ do: 'shoot-off', personId: 'p1' });
  });
  it('one canceled, on again or only postponed after all, gives it back on its day', () => {
    expect(askFor({ ...yes, off: 'canceled' }, '')).toEqual({ do: 'shoot-on', personId: 'p1', day: '2026-12-07' });
    expect(askFor({ ...yes, off: 'canceled', said: '2026-12-07 2' }, 'postponed')).toEqual({ do: 'shoot-on', personId: 'p1', day: '2026-12-07' });
    expect(askFor({ ...yes, off: 'canceled', said: undefined }, '').day).toBe('');
  });
  it('asks nothing for a postponed shoot, or a link with no one from Rounds', () => {
    expect(askFor(yes, 'postponed')).toBeNull();
    expect(askFor({ ...yes, off: 'postponed' }, '')).toBeNull();
    expect(askFor({ ...yes, fromId: '' }, 'canceled')).toBeNull();
    expect(askFor({ ...yes, fromApp: 'the-eye' }, 'canceled')).toBeNull();
    expect(askFor(null, 'canceled')).toBeNull();
  });
});

describe('shootOff', () => {
  it('says The Eye\'s word for it', () => {
    expect(shootOff({ status: 'canceled' })).toBe('Canceled');
    expect(shootOff({ status: 'rescheduled' })).toBe('Postponed');
  });
  it('is nothing for a shoot that is on', () => {
    for (const status of ['prospect', 'planning', 'waiting_to_shoot', 'captured', 'delivered']) expect(shootOff({ status })).toBe('');
  });
  it('is nothing for no shoot, no status or an odd one', () => {
    for (const s of [null, undefined, {}, { status: 'toString' }]) expect(shootOff(s)).toBe('');
  });
});

describe('shootFlag', () => {
  it('says who it is for while it is on', () => {
    expect(shootFlag({ name: 'Ana', off: '' })).toBe('For Ana');
    expect(shootFlag({ name: 'Ana' })).toBe('For Ana');
  });
  it('leads with canceled or postponed, so a long name never hides it', () => {
    expect(shootFlag({ name: 'Ana', off: 'Canceled' })).toBe('Canceled: Ana');
    expect(shootFlag({ name: 'Ana', off: 'Postponed' })).toBe('Postponed: Ana');
  });
});
