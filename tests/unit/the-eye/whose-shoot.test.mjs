// the-eye/components/whose-shoot.js: Whose shoot is it? (Commissioned, Collab,
// Personal) on a shoot, in place of the talent's Booked me (Starky, 18 Dec).
import { describe, it, expect, beforeEach } from 'vitest';

let ed;
beforeEach(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/whose-shoot.js?' + Math.random());
  ed = {};
  window.EyeParts.addWhoseShoot(ed);
});

describe('the three answers', () => {
  it('are Commissioned, Collab and Personal, in that order', () => {
    expect(ed.WHOSE_KEYS).toEqual(['commissioned', 'collab', 'personal']);
    expect(ed.WHOSE_KEYS.map(k => ed.WHOSE_LABELS[k])).toEqual(['Commissioned', 'Collab', 'Personal']);
  });
  it('knows its own keys and nothing else', () => {
    expect(ed.isWhose('collab')).toBe(true);
    expect(ed.isWhose('client')).toBe(false);
    expect(ed.isWhose('')).toBe(false);
    expect(ed.isWhose(undefined)).toBe(false);
  });
});

describe('what a kind of shoot starts as', () => {
  it('kinds someone hires you for start Commissioned', () => {
    for (const k of ['headshot', 'branding', 'publicity', 'family', 'maternity', 'engagement', 'wedding', 'commercial', 'content_shoot', 'event']) {
      expect(ed.whoseByKind(k)).toBe('commissioned');
    }
  });
  it('tests, editorials and portfolio pieces start as a Collab', () => {
    expect(ed.whoseByKind('test_shoot')).toBe('collab');
    expect(ed.whoseByKind('editorial')).toBe('collab');
    expect(ed.whoseByKind('portfolio_building')).toBe('collab');
  });
  it('anything else, or no kind yet, is Personal', () => {
    expect(ed.whoseByKind('lighting_test')).toBe('personal');
    expect(ed.whoseByKind('other')).toBe('personal');
    expect(ed.whoseByKind('')).toBe('personal');
    expect(ed.whoseByKind(undefined)).toBe('personal');
  });
});

describe("a shoot's answer", () => {
  it('is its own when it was picked', () => {
    expect(ed.whoseOf({ whose: 'personal', category: 'headshot' })).toBe('personal');
    expect(ed.whoseOf({ whose: 'collab', talents: [{ bookedMe: true }] })).toBe('collab');
  });
  it('is Commissioned when an old talent was marked Booked me', () => {
    expect(ed.whoseOf({ category: 'test_shoot', talents: [{ name: 'A' }, { name: 'B', bookedMe: true }] })).toBe('commissioned');
  });
  it('a Booked me left off counts for nothing; then the kind decides', () => {
    expect(ed.whoseOf({ category: 'test_shoot', talents: [{ bookedMe: false }, null] })).toBe('collab');
  });
  it('an unknown saved answer is ignored', () => {
    expect(ed.whoseOf({ whose: 'client', category: 'other' })).toBe('personal');
  });
  it('no shoot at all reads as Personal', () => {
    expect(ed.whoseOf(null)).toBe('personal');
    expect(ed.whoseOf(undefined)).toBe('personal');
    expect(ed.whoseOf({})).toBe('personal');
  });
});
