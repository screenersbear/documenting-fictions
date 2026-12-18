// data/nudge.js: the pencil's bubble, at most once a day: one creative
// nudge, from your Dream list first, else a short list; Later brings it
// back two days on, one answered rests a week.
import { describe, it, expect, beforeEach, vi } from 'vitest';

let N;
beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  delete window.DFNudge;
  await import('../../../data/nudge.js');
  N = window.DFNudge;
});
const DAY = '2026-12-18';
const OLD = { since: '2026-01-01' }; // the shelf was opened before today
const ids = () => N.FIXED.map((n) => n.id);

describe('the state kept', () => {
  it('is tidied whatever came in', () => {
    expect(N.cleanState(null)).toEqual({ since: '', day: '', later: [], answered: [] });
    expect(N.cleanState([])).toEqual({ since: '', day: '', later: [], answered: [] });
    expect(N.cleanState({ day: 'Tuesday', later: [{ id: 'a', until: DAY }, { id: '', until: DAY }, { id: 'b', until: 'soon' }, null], answered: 'x' }))
      .toEqual({ since: '', day: '', later: [{ id: 'a', until: DAY }], answered: [] });
    expect(N.cleanState({ answered: [{ id: ' who ', day: DAY }, { id: 'x' }] }).answered).toEqual([{ id: 'who', day: DAY }]);
  });
  it('is read and written on the device, and read as fresh when it cannot be', () => {
    expect(N.readState(localStorage)).toEqual({ since: '', day: '', later: [], answered: [] });
    N.writeState(localStorage, { day: DAY, later: [], answered: [] });
    expect(N.readState(localStorage).day).toBe(DAY);
    localStorage.setItem(N.KEY, 'nope');
    expect(N.readState(localStorage).day).toBe('');
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(() => N.writeState(broken, {})).not.toThrow();
  });
  it('counts days across months and years', () => {
    expect(N.addDays('2026-12-31', 2)).toBe('2027-01-02');
    expect(N.addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(N.addDays(DAY, 0)).toBe(DAY);
  });
});

describe("today's nudge", () => {
  it('is one from the short list, a different one the next day', () => {
    const a = N.pick(OLD, DAY);
    const b = N.pick(OLD, N.addDays(DAY, 1));
    expect(ids()).toContain(a.id);
    expect(ids()).toContain(b.id);
    expect(a.id).not.toBe(b.id);
    expect(a).toEqual(expect.objectContaining({ words: expect.any(String), go: expect.any(String) }));
  });
  it('is none once one was shown today, or with no day', () => {
    expect(N.pick({ ...OLD, day: DAY }, DAY)).toBeNull();
    expect(N.pick(OLD, 'today')).toBeNull();
    expect(N.pick({ ...OLD, day: DAY }, N.addDays(DAY, 1))).not.toBeNull();
  });
  it('starts from your Dream list: a person with no idea yet', () => {
    const dream = [{ id: 'b', name: 'Acme', kind: 'brand' }, { id: 'p', name: 'Maya Lin', kind: 'person', idea: 'Neon' }, { id: 'q', name: '  Noor  Ali ', kind: 'person', idea: '' }, null, { id: '', name: 'x' }];
    expect(N.ownNudges(dream)).toEqual([{ id: 'dream:q', words: 'Got an idea for Noor yet?', go: 'idea', dream: 'q' }]);
    expect(N.pick(OLD, DAY, { dream }).id).toBe('dream:q');
    expect(N.ownNudges(null)).toEqual([]);
  });
  it('rests one answered for a week', () => {
    const dream = [{ id: 'q', name: 'Noor', kind: 'person' }];
    let s = N.answered(OLD, 'dream:q', DAY);
    expect(N.pick(s, N.addDays(DAY, 1), { dream }).id).not.toBe('dream:q');
    expect(N.pick(s, N.addDays(DAY, 7), { dream }).id).toBe('dream:q');
    s = N.answered(N.answered(OLD, 'a', '2026-01-01'), 'b', DAY);
    expect(s.answered).toEqual([{ id: 'b', day: DAY }]);
  });
  it('brings one put off with Later back two days on, first', () => {
    const first = N.pick(OLD, DAY);
    const s = N.later(OLD, first.id, DAY);
    expect(s.day).toBe(DAY);
    expect(s.later).toEqual([{ id: first.id, until: N.addDays(DAY, N.LATER_DAYS) }]);
    expect(N.pick(s, N.addDays(DAY, 1)).id).not.toBe(first.id);
    expect(N.pick(s, N.addDays(DAY, 2)).id).toBe(first.id);
    expect(N.pick(s, N.addDays(DAY, 5)).id).toBe(first.id);
    expect(N.later(s, first.id, DAY).later).toHaveLength(1);
  });
  it('a later one answered stops coming back', () => {
    const s = N.answered(N.later(OLD, 'who', DAY), 'who', DAY);
    expect(s.later).toEqual([]);
  });
  it('a Dream-list one put off comes back only while they are still on it', () => {
    const s = N.later(OLD, 'dream:gone', DAY);
    expect(N.pick(s, N.addDays(DAY, 3)).id).not.toBe('dream:gone');
  });
  it('is none when every one rests or waits', () => {
    let s = OLD;
    for (const id of ids()) s = N.answered(s, id, DAY);
    expect(N.pick({ ...s, day: '' }, N.addDays(DAY, 1))).toBeNull();
    let w = OLD;
    for (const id of ids()) w = N.later(w, id, DAY);
    expect(N.pick({ ...w, day: '' }, N.addDays(DAY, 1))).toBeNull();
  });
  it('is none the first day the shelf is opened, and from the next day on there is one', () => {
    expect(N.pick({}, DAY)).toBeNull();
    const s = N.met({}, DAY);
    expect(s.since).toBe(DAY);
    expect(N.pick(s, DAY)).toBeNull();
    expect(N.pick(s, N.addDays(DAY, 1))).not.toBeNull();
    expect(N.pick({ since: N.addDays(DAY, 3) }, DAY)).toBeNull();
    expect(N.met(s, N.addDays(DAY, 5)).since).toBe(DAY);
    expect(N.met({}, 'soon').since).toBe('');
    expect(N.cleanState({ since: 'Monday' }).since).toBe('');
  });
  it('marks a day shown', () => {
    expect(N.shown({}, DAY)).toEqual({ since: '', day: DAY, later: [], answered: [] });
  });
});
