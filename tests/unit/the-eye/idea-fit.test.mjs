// the-eye/components/idea-fit.js: the Ideas sheet sorted by the shoot's
// tags (Starky, 10 Dec): the shoot's tags, what an idea fits, the order.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

let ed;
let addIdeaFit;
beforeAll(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/idea-fit.js');
  ({ addIdeaFit } = window.EyeParts);
});
beforeEach(() => {
  ed = { CATEGORY_LABELS: { fashion: 'Fashion', headshot: 'Headshot', other: 'Other', uncategorized: 'Uncategorized' } };
  addIdeaFit(ed);
});

describe('shootTagNames', () => {
  it('its kind, framework tags, place and lighting setups, in that order', () => {
    const s = { category: 'headshot', frameworkTags: [{ tag: 'Cinematic' }], location: { name: 'Rooftop' }, lightingSetups: [{ name: 'Clamshell' }] };
    expect(ed.shootTagNames(s)).toEqual(['Headshot', 'Cinematic', 'Rooftop', 'Clamshell']);
  });
  it('each once, whatever its case, trimmed', () => {
    const s = { category: 'fashion', frameworkTags: [{ tag: ' fashion ' }, { tag: 'Golden  hour' }], lightingSetups: [{ name: 'golden hour' }] };
    expect(ed.shootTagNames(s)).toEqual(['Fashion', 'Golden hour']);
  });
  it('leaves out no kind, Other and blanks', () => {
    expect(ed.shootTagNames({ category: 'other', frameworkTags: [{ tag: 'Other' }, null, { tag: '' }], location: {}, lightingSetups: [null, {}] })).toEqual([]);
    expect(ed.shootTagNames({ category: 'uncategorized' })).toEqual([]);
  });
  it('an Uncategorized tag says nothing either', () => {
    expect(ed.shootTagNames({ frameworkTags: [{ tag: 'uncategorized' }, { tag: 'Moody' }] })).toEqual(['Moody']);
  });
  it('none for no shoot', () => {
    expect(ed.shootTagNames(null)).toEqual([]);
    expect(ed.shootTagNames(undefined)).toEqual([]);
  });
  it('a kind it has no word for is left out', () => {
    expect(ed.shootTagNames({ category: 'wedding' })).toEqual([]);
  });
  it('works with no kinds known', () => {
    const bare = {};
    addIdeaFit(bare);
    expect(bare.shootTagNames({ category: 'fashion', frameworkTags: [{ tag: 'Moody' }] })).toEqual(['Moody']);
  });
});

describe('ideaFits', () => {
  it('a tag one of its photos is filed under, whatever its case', () => {
    expect(ed.ideaFits({ name: 'Mirror', tags: ['fashion', 'Hands'] }, ['Fashion', 'Rooftop'])).toEqual(['Fashion']);
  });
  it('a tag its name or note says as a word', () => {
    expect(ed.ideaFits({ name: 'Rooftop mirror', note: 'Golden hour, low.' }, ['Golden hour', 'Rooftop', 'Studio'])).toEqual(['Golden hour', 'Rooftop']);
  });
  it('not part of a longer word', () => {
    expect(ed.ideaFits({ name: 'Fashionable smoke', note: 'pre-fashion era' }, ['Fashion'])).toEqual(['Fashion']);
    expect(ed.ideaFits({ name: 'Fashionable smoke' }, ['Fashion'])).toEqual([]);
  });
  it('a tag with signs in it is read as words, not a pattern', () => {
    expect(ed.ideaFits({ note: 'shot on a 50mm (f/1.4)' }, ['(f/1.4)'])).toEqual(['(f/1.4)']);
    expect(ed.ideaFits({ note: 'anything' }, ['.*'])).toEqual([]);
  });
  it('none for no tags or no idea', () => {
    expect(ed.ideaFits({ name: 'Mirror' }, [])).toEqual([]);
    expect(ed.ideaFits(null, ['Fashion'])).toEqual([]);
    expect(ed.ideaFits({ name: 'Mirror' }, undefined)).toEqual([]);
  });
});

describe('ideasByTags', () => {
  const ideas = [
    { id: 'a', name: 'Smoke' },
    { id: 'b', name: 'Mirror', tags: ['Fashion'] },
    { id: 'c', name: 'Rooftop fashion' },
    { id: 'd', name: 'Hands' },
  ];
  it('the ones that fit most first, the rest in the order they came', () => {
    const got = ed.ideasByTags(ideas, ['Fashion', 'Rooftop']);
    expect(got.map(i => [i.id, i.fits])).toEqual([['c', ['Fashion', 'Rooftop']], ['b', ['Fashion']], ['a', []], ['d', []]]);
  });
  it('keeps the order when nothing fits', () => {
    expect(ed.ideasByTags(ideas, []).map(i => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('does not change the ideas it was given', () => {
    ed.ideasByTags(ideas, ['Fashion']);
    expect(ideas[1]).toEqual({ id: 'b', name: 'Mirror', tags: ['Fashion'] });
  });
  it('none for none', () => {
    expect(ed.ideasByTags(undefined, ['Fashion'])).toEqual([]);
    expect(ed.ideasByTags([], ['Fashion'])).toEqual([]);
  });
});

describe('fitsWords', () => {
  it('one, two or more tags', () => {
    expect(ed.fitsWords(['Fashion'])).toBe('Fits Fashion');
    expect(ed.fitsWords(['Fashion', 'Rooftop'])).toBe('Fits Fashion and Rooftop');
    expect(ed.fitsWords(['A', 'B', 'C'])).toBe('Fits A, B and C');
  });
  it('nothing for none', () => {
    expect(ed.fitsWords([])).toBe('');
    expect(ed.fitsWords(undefined)).toBe('');
  });
});
