// ref/data/tray-order.js: a board's own tags first along its tray (Starky, 7 Dec).
import { describe, it, expect } from 'vitest';
import { MOST, bumpFirst, firstFromSections, trayOrder } from '../../../ref/data/tray-order.js';

describe('bumpFirst', () => {
  it('puts a tag at the front, or moves it there', () => {
    expect(bumpFirst([], 't1')).toEqual(['t1']);
    expect(bumpFirst(['t1', 't2', 't3'], 't3')).toEqual(['t3', 't1', 't2']);
    expect(bumpFirst(['t1', 't2'], 't1')).toEqual(['t1', 't2']);
  });
  it('starts from none for nothing, or not a list, and drops what is not an id', () => {
    expect(bumpFirst(undefined, 't1')).toEqual(['t1']);
    expect(bumpFirst('t2', 't1')).toEqual(['t1']);
    expect(bumpFirst(['t2', '', 3, null], 't1')).toEqual(['t1', 't2']);
  });
  it('changes nothing for no tag', () => {
    expect(bumpFirst(['t1'], '')).toEqual(['t1']);
    expect(bumpFirst(['t1'], undefined)).toEqual(['t1']);
    expect(bumpFirst(['t1'], 7)).toEqual(['t1']);
  });
  it(`keeps at most ${MOST}, the oldest dropped`, () => {
    const many = Array.from({ length: MOST }, (_, i) => `t${i}`);
    const r = bumpFirst(many, 'new');
    expect(r).toHaveLength(MOST);
    expect(r[0]).toBe('new');
    expect(r).not.toContain(`t${MOST - 1}`);
    expect(bumpFirst([...many, 'x', 'y'], '')).toHaveLength(MOST);
  });
});

describe('firstFromSections', () => {
  it('takes each section\'s tags in order, each once', () => {
    expect(firstFromSections([{ tags: ['a', 'b'] }, { tags: ['b', 'c'] }, { tags: [] }])).toEqual(['a', 'b', 'c']);
  });
  it('is none for no sections, or sections with no tags', () => {
    expect(firstFromSections()).toEqual([]);
    expect(firstFromSections([])).toEqual([]);
    expect(firstFromSections([{ all: true }, null, { tags: 'a' }])).toEqual([]);
  });
  it(`keeps at most ${MOST}`, () => {
    const tags = Array.from({ length: MOST + 5 }, (_, i) => `t${i}`);
    expect(firstFromSections([{ tags }])).toHaveLength(MOST);
  });
});

describe('trayOrder', () => {
  const T = ['incoming', 'favorites', 'a', 'b', 'c'].map((id) => ({ id, name: id }));
  it('puts the board\'s own tags first, in its order, then the rest as they were', () => {
    expect(trayOrder(T, ['c', 'a']).map((t) => t.id)).toEqual(['c', 'a', 'incoming', 'favorites', 'b']);
  });
  it('leaves the order alone with none of its own', () => {
    expect(trayOrder(T, []).map((t) => t.id)).toEqual(['incoming', 'favorites', 'a', 'b', 'c']);
    expect(trayOrder(T, undefined).map((t) => t.id)).toEqual(['incoming', 'favorites', 'a', 'b', 'c']);
  });
  it('skips a tag that\'s gone, and one listed twice', () => {
    expect(trayOrder(T, ['gone', 'b', 'b']).map((t) => t.id)).toEqual(['b', 'incoming', 'favorites', 'a', 'c']);
  });
  it('is none with no tags', () => {
    expect(trayOrder(undefined, ['a'])).toEqual([]);
    expect(trayOrder([null], ['a'])).toEqual([]);
  });
});
