// the-eye/components/hired-for.js: Hired for, drawn to (Starky, 18 Dec):
// whose shoot each one is, the two sides in counts, and the sentence over them.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/hired-for.js');

function app() {
  const ed = {
    whoseByKind: k => (['headshot', 'commercial'].includes(k) ? 'commissioned' : 'personal'),
    CATEGORY_LABELS: { headshot: 'Headshot', surreal: 'Surreal', commercial: 'Commercial' },
    CATEGORY_PLURAL_LABELS: { headshot: 'Headshots', commercial: '' },
  };
  window.EyeParts.addHiredFor(ed);
  return ed;
}
const vl = (tag, frameworkId = 'vl') => ({ frameworkId, tag });

describe('addHiredFor', () => {
  it('adds exactly its names, and keeps what is on window.EyeParts', async () => {
    const ed = {};
    window.EyeParts.addHiredFor(ed);
    expect(Object.keys(ed)).toEqual(['shootWhose', 'hiredForData', 'hiredForSentence']);
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/hired-for.js');
    expect(window.EyeParts.other).toBe(1);
  });
});

describe('shootWhose', () => {
  const ed = app();
  it('takes the shoot\'s own answer first', () => {
    expect(ed.shootWhose({ whose: 'collab', category: 'headshot' })).toBe('collab');
    expect(ed.shootWhose({ whose: 'personal', talents: [{ bookedMe: true }] })).toBe('personal');
    expect(ed.shootWhose({ whose: 'commissioned', category: 'surreal' })).toBe('commissioned');
  });
  it('then whether any talent booked you', () => {
    expect(ed.shootWhose({ whose: 'other', category: 'surreal', talents: [{ bookedMe: false }, { bookedMe: true }] })).toBe('commissioned');
    expect(ed.shootWhose({ category: 'headshot', talents: [null, { bookedMe: false }, { name: 'x' }] })).toBe('personal');
  });
  it('then what that kind of shoot usually is', () => {
    expect(ed.shootWhose({ category: 'headshot', talents: [{ name: 'x' }] })).toBe('commissioned');
    expect(ed.shootWhose({ category: 'surreal' })).toBe('personal');
    expect(ed.shootWhose({})).toBe('personal');
  });
});

describe('hiredForData', () => {
  const ed = app();
  it('splits the shoots, collabs with what you make yourself, most first', () => {
    const d = ed.hiredForData([
      { category: 'headshot', frameworkTags: [vl('Clean'), vl('Clean'), vl('Other', 'genre')] },
      { category: 'headshot' },
      { category: 'commercial', frameworkTags: [vl('Bold')] },
      { category: 'surreal', whose: 'collab', frameworkTags: [vl('Dreamy'), null] },
      { category: '', whose: 'personal', frameworkTags: [vl('Dreamy'), vl('Airy')] },
    ], 'vl');
    expect(d.hired).toEqual({
      count: 3,
      kinds: [{ key: 'headshot', value: 2, label: 'Headshot', plural: 'Headshots' }, { key: 'commercial', value: 1, label: 'Commercial', plural: '' }],
      styles: [{ key: 'Clean', value: 2, label: 'Clean' }, { key: 'Bold', value: 1, label: 'Bold' }],
    });
    expect(d.drawn).toEqual({
      count: 2,
      kinds: [{ key: 'surreal', value: 1, label: 'Surreal', plural: '' }, { key: 'uncategorized', value: 1, label: 'Uncategorized', plural: '' }],
      styles: [{ key: 'Dreamy', value: 2, label: 'Dreamy' }, { key: 'Airy', value: 1, label: 'Airy' }],
    });
  });
  it('puts the most first, and a tie in the order of its name', () => {
    const d = ed.hiredForData([
      { category: 'surreal', frameworkTags: [vl('Moody')] },
      { category: 'headshot', whose: 'personal', frameworkTags: [vl('Airy')] },
      { category: 'surreal', frameworkTags: [vl('Moody')] },
      { category: 'commercial', whose: 'personal', frameworkTags: [vl('Bold')] },
    ], 'vl');
    expect(d.drawn.kinds.map(k => k.key)).toEqual(['surreal', 'commercial', 'headshot']);
    expect(d.drawn.styles.map(k => k.key)).toEqual(['Moody', 'Airy', 'Bold']);
  });
  it('is empty on both sides with no shoots', () => {
    const empty = { count: 0, kinds: [], styles: [] };
    expect(ed.hiredForData(undefined, 'vl')).toEqual({ hired: empty, drawn: empty });
  });
});

describe('hiredForSentence', () => {
  const ed = app();
  it('says what you are hired for and the look you make for yourself', () => {
    const d = ed.hiredForData([{ category: 'headshot' }, { category: 'surreal', frameworkTags: [vl('Dreamy')] }], 'vl');
    expect(ed.hiredForSentence(d)).toBe("Most of what you're hired for is headshots. Most of what you make for yourself is dreamy.");
  });
  it('falls back to the kind you make for yourself, and to its label', () => {
    const d = ed.hiredForData([{ category: 'commercial' }, { category: 'surreal' }], 'vl');
    expect(ed.hiredForSentence(d)).toBe("Most of what you're hired for is commercial. Most of what you make for yourself is surreal.");
  });
  it('skips shoots with no kind, and says nothing with nothing to say', () => {
    expect(ed.hiredForSentence(ed.hiredForData([{ category: '' }, { category: '', whose: 'commissioned' }], 'vl'))).toBe('');
    expect(ed.hiredForSentence(ed.hiredForData([{ category: '' }, { category: 'surreal' }], 'vl'))).toBe('Most of what you make for yourself is surreal.');
  });
});

describe('with the app\'s own parts (Stats came up empty: it asked for a part that was gone)', () => {
  it('works out whose shoot it is from its kind, by whose-shoot.js', async () => {
    await import('../../../the-eye/components/whose-shoot.js');
    const ed = { CATEGORY_LABELS: {}, CATEGORY_PLURAL_LABELS: {} };
    window.EyeParts.addWhoseShoot(ed);
    window.EyeParts.addHiredFor(ed);
    expect(ed.shootWhose({ category: 'headshot' })).toBe('commissioned');
    expect(ed.shootWhose({ category: 'editorial' })).toBe('collab');
    expect(ed.shootWhose({ category: '' })).toBe('personal');
    expect(ed.shootWhose({})).toBe('personal');
  });
});
