// shared/data/where.js: Where I want to be, one to three directions in your
// own words, kept on the device (df-where).
import { describe, it, expect, beforeEach, vi } from 'vitest';

let W;
beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  delete window.DFWhere;
  await import('../../../shared/data/where.js');
  W = window.DFWhere;
});

describe('Where I want to be', () => {
  it('starts with none', () => {
    expect(W.readWhere(localStorage)).toEqual([]);
    expect(W.KEY).toBe('df-where');
  });
  it('keeps up to three, tidied, blanks and non-words left out', () => {
    expect(W.setWhere(localStorage, ['  more   surreal portraits ', '', 7, 'travel', 'film', 'one too many'])).toEqual(['more surreal portraits', 'travel', 'film']);
    expect(W.readWhere(localStorage)).toEqual(['more surreal portraits', 'travel', 'film']);
  });
  it('cuts a long one, and reads only a list of words', () => {
    expect(W.setWhere(localStorage, ['x'.repeat(300)])[0]).toHaveLength(W.LONG);
    localStorage.setItem('df-where', '{"a":1}');
    expect(W.readWhere(localStorage)).toEqual([]);
    localStorage.setItem('df-where', 'nope');
    expect(W.readWhere(localStorage)).toEqual([]);
    localStorage.setItem('df-where', JSON.stringify(['a', null, ' b ', 'c', 'd']));
    expect(W.readWhere(localStorage)).toEqual(['a', 'b', 'c']);
  });
  it('none kept takes the key away', () => {
    W.setWhere(localStorage, ['travel']);
    expect(W.setWhere(localStorage, ['  '])).toEqual([]);
    expect(localStorage.getItem('df-where')).toBeNull();
    expect(W.setWhere(localStorage, null)).toEqual([]);
  });
  it('gives what it kept even when storage refuses', () => {
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => { throw new Error('no'); } };
    expect(W.setWhere(broken, ['film'])).toEqual(['film']);
    expect(W.setWhere(broken, [])).toEqual([]);
    expect(W.readWhere(broken)).toEqual([]);
  });
});
