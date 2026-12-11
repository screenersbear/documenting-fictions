// contact-sheet/data/incoming.js: what's in Layouts' INCOMING section (Starky,
// 6 Dec): every hand-off of finals from The Eye made into posts, newest first.
import { describe, it, expect } from 'vitest';
import { incomingOf, incomingLine, clearedLink, clearLine } from '../../../contact-sheet/data/incoming.js';

const hand = (id, createdAt, more = {}) => ({ id, type: 'finals', fromApp: 'the-eye', toApp: 'contact-sheet', createdAt, madeAt: createdAt, postIds: ['a', 'b'], ...more });

describe('incomingOf', () => {
  it('lists the hand-offs made into posts, newest first', () => {
    const got = incomingOf([hand('old', '2026-11-30T23:59:00Z'), hand('new', '2026-12-01T00:01:00Z'), hand('mid', '2026-12-01T00:00:00Z')]);
    expect(got.map((l) => l.id)).toEqual(['new', 'mid', 'old']);
  });

  it('keeps ones whose slip was looked over or tucked away', () => {
    const got = incomingOf([hand('seen', '2026-12-01', { openedAt: '2026-12-02' }), hand('tucked', '2026-12-03', { tuckedAt: '2026-12-03' })]);
    expect(got.map((l) => l.id)).toEqual(['tucked', 'seen']);
  });

  it('leaves out ones not made yet, with no posts, or not finals for Layouts', () => {
    const got = incomingOf([
      hand('waiting', '2026-12-01', { madeAt: '' }),
      hand('none', '2026-12-01', { postIds: [] }),
      hand('broken', '2026-12-01', { postIds: 'a' }),
      hand('board', '2026-12-01', { type: 'board' }),
      hand('ref', '2026-12-01', { toApp: 'ref' }),
      null,
      hand('kept', '2026-12-01'),
    ]);
    expect(got.map((l) => l.id)).toEqual(['kept']);
  });

  it('leaves out ones cleared away, and keeps the rest', () => {
    const got = incomingOf([hand('gone', '2026-12-02', { openedAt: '2026-12-02', clearedAt: '2026-12-10' }), hand('kept', '2026-12-01', { tuckedAt: '2026-12-01' })]);
    expect(got.map((l) => l.id)).toEqual(['kept']);
  });

  it('keeps one whose clear mark is empty', () => {
    expect(incomingOf([hand('kept', '2026-12-01', { clearedAt: '' })]).map((l) => l.id)).toEqual(['kept']);
  });

  it('orders by when it was made when it has no date of its own', () => {
    const got = incomingOf([
      hand('created', '2026-12-04'),
      hand('made', undefined, { madeAt: '2026-12-05' }),
      hand('first', '2026-12-03'),
    ]);
    expect(got.map((l) => l.id)).toEqual(['made', 'created', 'first']);
  });

  it('gives nothing for nothing or bad input', () => {
    expect(incomingOf([])).toEqual([]);
    expect(incomingOf(undefined)).toEqual([]);
    expect(incomingOf('links')).toEqual([]);
  });

  it('leaves the list it was given as it was', () => {
    const links = [hand('a', '2026-12-01'), hand('b', '2026-12-02')];
    incomingOf(links);
    expect(links.map((l) => l.id)).toEqual(['a', 'b']);
  });

  it('copes with a very long list', () => {
    const many = Array.from({ length: 5000 }, (_, i) => hand(`h${i}`, new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString()));
    const got = incomingOf(many);
    expect(got).toHaveLength(5000);
    expect(got[0].id).toBe('h4999');
    expect(got[4999].id).toBe('h0');
  });
});

describe('incomingLine', () => {
  it('counts finals and posts', () => {
    expect(incomingLine(6, 2)).toBe('6 finals · 2 posts');
  });

  it('says one of each in the singular', () => {
    expect(incomingLine(1, 1)).toBe('1 final · 1 post');
  });

  it('says zero for nothing, and for bad or negative counts', () => {
    expect(incomingLine(0, 0)).toBe('0 finals · 0 posts');
    expect(incomingLine(-3, NaN)).toBe('0 finals · 0 posts');
    expect(incomingLine(undefined, '2')).toBe('0 finals · 0 posts');
    expect(incomingLine(Infinity, 2)).toBe('0 finals · 2 posts');
  });

  it('drops parts of a count', () => {
    expect(incomingLine(2.7, 1.2)).toBe('2 finals · 1 post');
  });

  it('copes with very large counts', () => {
    expect(incomingLine(1e6, 1e6)).toBe('1000000 finals · 1000000 posts');
  });
});

describe('clearedLink', () => {
  it('marks only the hand-off as cleared, keeping all else', () => {
    const l = hand('x', '2026-12-01', { openedAt: '2026-12-02', title: 'Rooftop' });
    const got = clearedLink(l, '2026-12-10T12:00:00Z');
    expect(got).toEqual({ ...l, clearedAt: '2026-12-10T12:00:00Z' });
    expect(got.postIds).toEqual(['a', 'b']);
    expect(l.clearedAt).toBeUndefined();
  });

  it('stamps now when no time is given', () => {
    const got = clearedLink(hand('x', '2026-12-01'));
    expect(Number.isNaN(Date.parse(got.clearedAt))).toBe(false);
  });

  it('takes a cleared one off the list', () => {
    expect(incomingOf([clearedLink(hand('x', '2026-12-01'), '2026-12-10')])).toEqual([]);
  });
});

describe('clearLine', () => {
  it('says the posts stay', () => {
    expect(clearLine(2)).toBe('It comes off Incoming. Its 2 posts stay in your layouts, photos and all.');
  });

  it('says one post', () => {
    expect(clearLine(1)).toBe('It comes off Incoming. Its post stays in your layouts, photos and all.');
  });

  it('says only that it comes off with none or bad counts', () => {
    expect(clearLine(0)).toBe('It comes off Incoming.');
    expect(clearLine(-3)).toBe('It comes off Incoming.');
    expect(clearLine(NaN)).toBe('It comes off Incoming.');
    expect(clearLine(undefined)).toBe('It comes off Incoming.');
  });

  it('counts whole posts', () => {
    expect(clearLine(3.7)).toBe('It comes off Incoming. Its 3 posts stay in your layouts, photos and all.');
  });
});
