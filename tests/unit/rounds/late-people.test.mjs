// rounds/data/late-people.js: people added to a shoot after Rounds brought in
// everyone on it (24 Dec): they never came in.
import { describe, it, expect } from 'vitest';
import { onKey, knownFrom, latePeople } from '../../../rounds/data/late-people.js';

const t = (id, name) => ({ id, name });
const shoot = (o) => ({ id: 's1', date: '2026-11-10', status: 'captured', talents: [t('t1', 'Ana')], teamMembers: [], ...o });
const names = (r) => (r.late.s1 || []).map((p) => p.name);

describe('onKey', () => {
  it('is a talent by their place in The Eye, else by name', () => {
    expect(onKey({ photoKey: 's1__talent_t1', name: 'Ana' })).toBe('s1__talent_t1');
    expect(onKey({ photoKey: '', name: ' Jules  K ' })).toBe('name:jules k');
    expect(onKey({ name: undefined })).toBe('name:');
  });
});

describe('knownFrom', () => {
  it('is everyone noted when the shoot came in, not someone added since', () => {
    expect(knownFrom(shoot({ talents: [t('t1', 'Ana'), t('t2', 'Lee')] }), ['ana'])).toEqual(['s1__talent_t1']);
  });
  it('keeps the place of a name since changed, so it does not count as someone new', () => {
    const s = shoot({ talents: [t('t1', 'Anna')] });
    const had = knownFrom(s, ['Ana']);
    expect(had).toEqual(['name:ana']);
    expect(latePeople([s], ['s1'], { s1: had }).late).toEqual({});
  });
  it('with nothing noted, is everyone on it now', () => {
    expect(knownFrom(shoot(), undefined)).toEqual(['s1__talent_t1']);
    expect(knownFrom({ id: 's1' }, undefined)).toEqual([]);
    expect(knownFrom(shoot(), [])).toEqual([]);
  });
});

describe('latePeople', () => {
  const known = { s1: ['s1__talent_t1'] };
  it('is a talent or team member added since', () => {
    const r = latePeople([shoot({ talents: [t('t1', 'Ana'), t('t2', 'Lee')], teamMembers: [{ name: 'Jules', role: 'Makeup' }] })], ['s1'], known);
    expect(names(r)).toEqual(['Lee', 'Jules']);
    expect(r.known).toEqual({ s1: ['s1__talent_t1', 's1__talent_t2', 'name:jules'] });
    expect(known).toEqual({ s1: ['s1__talent_t1'] });
  });
  it('is no one when nothing was added, a name was changed, or someone was taken off', () => {
    expect(latePeople([shoot()], ['s1'], known).late).toEqual({});
    expect(latePeople([shoot({ talents: [t('t1', 'Anna B')] })], ['s1'], known).late).toEqual({});
    expect(latePeople([shoot({ talents: [] })], ['s1'], known)).toEqual({ late: {}, known: { s1: [] } });
    expect(latePeople([shoot({ talents: [t('t1', 'Ana'), t('t1', 'Ana')] })], ['s1'], known).late).toEqual({});
  });
  it('leaves shoots not seen before (everyone comes in), not known, not captured or with no day', () => {
    const two = [t('t1', 'Ana'), t('t2', 'Lee')];
    expect(latePeople([shoot({ talents: two })], [], known).late).toEqual({});
    expect(latePeople([shoot({ talents: two })], ['s1'], {}).late).toEqual({});
    expect(latePeople([shoot({ talents: two, status: 'planning' }), shoot({ id: 's2', date: '' })], ['s1'], known)).toEqual({ late: {}, known });
  });
  it('gets by with nothing', () => {
    expect(latePeople(undefined, [], undefined)).toEqual({ late: {}, known: {} });
    expect(latePeople([null, {}], [], null)).toEqual({ late: {}, known: {} });
  });
});
