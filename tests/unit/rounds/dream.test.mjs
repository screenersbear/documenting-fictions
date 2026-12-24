// rounds/data/dream.js: the Dream list (18 Dec): people and brands you dream
// of making something with, one line on why, an idea if you like. No moves.
import { describe, it, expect } from 'vitest';
import { DREAM_KINDS, cleanEntry, cleanList, putEntry, dropEntry, entryFor, withPerson, ideaFor, forRef } from '../../../rounds/data/dream.js';

const ana = { id: 'd1', name: 'Ana Ruiz', kind: 'person', why: 'Her colour sense', idea: 'Portraits in a laundromat', personId: 'p1' };
const nike = { id: 'd2', name: 'Nike', kind: 'brand', why: 'Movement', idea: '', personId: '' };

describe('DREAM_KINDS', () => {
  it('are a person or a brand', () => {
    expect(DREAM_KINDS).toEqual({ person: 'Person', brand: 'Brand' });
  });
});

describe('cleanEntry', () => {
  it('keeps an entry, trimmed', () => {
    expect(cleanEntry({ ...ana, name: '  Ana Ruiz ', why: ' Her colour sense ' })).toEqual(ana);
  });
  it('gives its name as its id when it has none, and a person unless a brand', () => {
    expect(cleanEntry({ name: 'Bo', kind: 'band', why: 3 })).toEqual({ id: 'Bo', name: 'Bo', kind: 'person', why: '', idea: '', personId: '' });
    expect(cleanEntry({ name: 'Nike', kind: 'brand' }).kind).toBe('brand');
  });
  it('is nothing without a name, or for anything not an entry', () => {
    expect(cleanEntry({ name: '  ' })).toBe(null);
    expect(cleanEntry({ name: 4 })).toBe(null);
    expect(cleanEntry(null)).toBe(null);
    expect(cleanEntry('Ana')).toBe(null);
  });
});

describe('cleanList', () => {
  it('keeps the entries, leaving out the rest', () => {
    expect(cleanList([ana, null, { name: '' }, nike])).toEqual([ana, nike]);
  });
  it('is empty for no list', () => {
    expect(cleanList(undefined)).toEqual([]);
    expect(cleanList({ a: 1 })).toEqual([]);
    expect(cleanList([])).toEqual([]);
  });
});

describe('putEntry and dropEntry', () => {
  it('adds a new one at the top', () => {
    expect(putEntry([nike], ana)).toEqual([ana, nike]);
    expect(putEntry(undefined, ana)).toEqual([ana]);
  });
  it('puts a changed one in its own place', () => {
    const bo = { id: 'd3', name: 'Bo' };
    const list = putEntry(putEntry([nike], bo), ana);
    expect(putEntry(list, { ...nike, why: 'Speed' }).map((e) => [e.id, e.why])).toEqual([['d1', 'Her colour sense'], ['d3', ''], ['d2', 'Speed']]);
    expect(putEntry(list, { ...ana, why: 'Light' })[0].why).toBe('Light');
  });
  it('leaves the list as it is for an entry with no name', () => {
    expect(putEntry([ana, null], { name: '' })).toEqual([ana]);
  });
  it('takes one off by its id', () => {
    expect(dropEntry([ana, nike], 'd1')).toEqual([nike]);
    expect(dropEntry([ana], 'nobody')).toEqual([ana]);
    expect(dropEntry(undefined, 'd1')).toEqual([]);
  });
});

describe('entryFor and ideaFor', () => {
  it('finds someone by their id in Rounds, else by their name', () => {
    expect(entryFor([nike, ana], { id: 'p1', name: 'Someone else' })).toEqual(ana);
    expect(entryFor([nike, ana], { id: 'x', name: ' ana RUIZ' })).toEqual(ana);
    expect(entryFor([{ ...nike, personId: '' }], { id: '', name: 'Bo' })).toBe(null);
  });
  it('is nothing for someone not on the list, or nobody', () => {
    expect(entryFor([ana], { id: 'x', name: 'Bo' })).toBe(null);
    expect(entryFor([ana], null)).toBe(null);
  });
  it('gives the idea for them, or nothing', () => {
    expect(ideaFor([ana], { id: 'p1' })).toBe('Portraits in a laundromat');
    expect(ideaFor([ana], { id: 'x', name: 'Bo' })).toBe('');
  });
});

describe('forRef', () => {
  it('is everyone on the list for Ref, without who they are in Rounds', () => {
    expect(forRef([ana, null, nike])).toEqual([
      { id: 'd1', name: 'Ana Ruiz', kind: 'person', why: 'Her colour sense', idea: 'Portraits in a laundromat' },
      { id: 'd2', name: 'Nike', kind: 'brand', why: 'Movement', idea: '' },
    ]);
    expect(forRef(undefined)).toEqual([]);
  });
});

describe('withPerson', () => {
  const rae = { id: 'p9', name: 'Rae Kim' };
  const entry = { id: 'dr-1', name: 'Rae Kim', kind: 'person', why: '', idea: '', personId: 'p9' };
  it('puts someone just added at the top, as a person', () => {
    expect(withPerson([ana, nike], rae, 'dr-1')).toEqual([entry, ana, nike]);
  });
  it('starts the list when there is none', () => {
    expect(withPerson([], rae, 'dr-1')).toEqual([entry]);
    expect(withPerson(null, rae, 'dr-1')).toEqual([entry]);
  });
  it('a name dreamt of before you met becomes them, in its place, its why and idea kept', () => {
    const before = { id: 'd3', name: 'rae kim', kind: 'person', why: 'Her stills', idea: 'Night market', personId: '' };
    expect(withPerson([ana, before], rae, 'dr-1')).toEqual([ana, { ...before, personId: 'p9' }]);
  });
  it('is on the list once, however often it is asked', () => {
    expect(withPerson([entry], rae, 'dr-2')).toEqual([entry]);
  });
  it('someone else in Rounds with the same name keeps their own entry', () => {
    const other = { ...entry, id: 'd4', personId: 'p2' };
    expect(withPerson([other], rae, 'dr-1')).toEqual([entry, other]);
  });
  it('someone with no name changes nothing', () => {
    expect(withPerson([ana], { id: 'p0', name: ' ' }, 'dr-1')).toEqual([ana]);
  });
});
