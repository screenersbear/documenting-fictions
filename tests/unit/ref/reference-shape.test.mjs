// ref/data/reference-shape.js: his reference library as it travels between devices.
import { describe, it, expect } from 'vitest';
import { FROM, isReference, syncLists } from '../../../ref/data/sync-shape.js';
import { REFERENCE_STORES, LOOK_EVERY, referenceLists, referencesFresh, referenceChanges, noReferenceChanges, referencesDue, referenceMark } from '../../../ref/data/reference-shape.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tag = (id, more = {}) => ({ id, name: id, from: FROM, ...more });
const ref = (id, folderIds = [], more = {}) => ({ id, from: FROM, favorite: false, ...more, folderIds });
const mine = (id, folderIds = []) => ({ id, folderIds });
const none = { folders: [], photos: [] };

describe('isReference', () => {
  it('is what came with the references', () => { expect(isReference(ref('a'))).toBe(true); });
  it('is not his own photo or tag', () => { expect(isReference(mine('a'))).toBe(false); expect(isReference({ from: 'eye' })).toBe(false); });
  it('is false for bad input', () => { for (const v of [null, undefined, 'references', 3]) expect(isReference(v)).toBe(false); });
});

describe('referenceLists', () => {
  it('gives the references and their tags, never the rest of the library', () => {
    expect(REFERENCE_STORES).toEqual(['folders', 'photos']);
    expect(referenceLists({ folders: [tag('t'), { id: 'own' }], photos: [ref('a', ['t']), mine('b', ['own'])] }))
      .toEqual({ folders: [tag('t')], photos: [ref('a', ['t'])] });
  });
  it('leaves his own tags and an old thumb off a reference, without changing it', () => {
    const a = ref('a', ['t', 'own'], { thumb: 'x' });
    expect(referenceLists({ folders: [tag('t'), { id: 'own' }], photos: [a] }).photos).toEqual([ref('a', ['t'])]);
    expect(a.folderIds).toEqual(['t', 'own']);
  });
  it('gives empty lists for nothing or bad input', () => {
    for (const v of [null, undefined, {}, { folders: 'x', photos: 4 }]) expect(referenceLists(v)).toEqual(none);
    expect(referenceLists({ photos: [{ id: 'a', from: FROM }] }).photos[0].folderIds).toEqual([]);
  });
});

describe('referencesFresh', () => {
  it('true with none here, whatever else is in the library', () => { expect(referencesFresh({ photos: [mine('a')] })).toBe(true); });
  it('false once one is here', () => { expect(referencesFresh({ photos: [mine('a'), ref('b')] })).toBe(false); });
  it('true for nothing or bad input', () => { for (const v of [null, {}, { photos: 'x' }]) expect(referencesFresh(v)).toBe(true); });
});

describe('referenceChanges', () => {
  const here = { folders: [tag('t'), { id: 'own' }], photos: [ref('a', ['t', 'own']), mine('m', ['own'])], boards: [], ideas: [] };
  it('brings in new references and tags', () => {
    const c = referenceChanges({}, { folders: [tag('t')], photos: [ref('a', ['t'])] }, same);
    expect(c).toEqual({ put: { folders: [tag('t')], photos: [ref('a', ['t'])] }, gone: none });
  });
  it('writes nothing when both agree, his own tag aside', () => {
    const c = referenceChanges(here, { folders: [tag('t')], photos: [ref('a', ['t'])] }, same);
    expect(noReferenceChanges(c)).toBe(true);
  });
  it('keeps his own tag on a reference changed elsewhere', () => {
    const c = referenceChanges(here, { folders: [tag('t')], photos: [ref('a', [], { favorite: true })] }, same);
    expect(c.put.photos).toEqual([ref('a', ['own'], { favorite: true })]);
  });
  it('takes a renamed tag', () => {
    expect(referenceChanges(here, { folders: [tag('t', { name: 'new' })], photos: [ref('a', ['t'])] }, same).put.folders).toEqual([tag('t', { name: 'new' })]);
  });
  it('takes away what was deleted elsewhere, never his own photos or tags', () => {
    expect(referenceChanges(here, none, same)).toEqual({ put: none, gone: { folders: ['t'], photos: ['a'] } });
  });
  it('keeps a deleted reference that a board or an idea here uses', () => {
    const boards = [{ id: 'b', pages: [{ images: [{ id: 'a' }] }] }];
    expect(referenceChanges({ ...here, boards }, none, same).gone.photos).toEqual([]);
    expect(referenceChanges({ ...here, ideas: [{ id: 'i', photoIds: ['a'] }] }, none, same).gone.photos).toEqual([]);
  });
  it('ignores records that are not references, and bad data', () => {
    expect(referenceChanges({}, { folders: [{ id: 'x' }], photos: [mine('y')] }, same)).toEqual({ put: none, gone: none });
    expect(referenceChanges({}, null, same)).toEqual({ put: none, gone: none });
  });
  it('copes with thousands', () => {
    const photos = Array.from({ length: 6000 }, (_, i) => ref(`p${i}`));
    expect(referenceChanges({}, { photos }, same).put.photos).toHaveLength(6000);
  });
});

describe('referenceChanges, a tag deleted there', () => {
  const here = (photos) => ({ folders: [tag('t'), tag('u')], photos });
  const there = { folders: [tag('u')], photos: [] };
  it("stays as this device's own while its own photos are in it", () => {
    const c = referenceChanges(here([{ id: 'p', folderIds: ['t'] }]), there, same);
    const { from, ...kept } = tag('t');
    expect(c.put.folders).toEqual([kept]);
    expect(c.gone.folders).toEqual([]);
  });
  it('goes when only references were in it, or nothing', () => {
    expect(referenceChanges(here([]), there, same).gone.folders).toEqual(['t']);
    const c = referenceChanges(here([ref('a', ['t'])]), { ...there, photos: [ref('a', [])] }, same);
    expect([c.put.folders, c.gone.folders]).toEqual([[], ['t']]);
  });
  it('one still there is left alone, whoever is in it', () => {
    const c = referenceChanges(here([{ id: 'p', folderIds: ['u'] }]), there, same);
    expect([c.put.folders, c.gone.folders]).toEqual([[], ['t']]);
  });
});

describe('noReferenceChanges', () => {
  it('true with nothing to put or take away', () => { expect(noReferenceChanges({ put: none, gone: none })).toBe(true); });
  it('false with something to put', () => { expect(noReferenceChanges({ put: { folders: [tag('t')], photos: [] }, gone: none })).toBe(false); });
  it('false with something gone', () => { expect(noReferenceChanges({ put: none, gone: { folders: [], photos: ['a'] } })).toBe(false); });
});

describe('referencesDue', () => {
  it('at first, and after a save', () => { expect(referencesDue(false, 0, 5)).toBe(true); expect(referencesDue(true, 99, 100)).toBe(true); });
  it('not again within the minute', () => { expect(referencesDue(false, 1000, 1000 + LOOK_EVERY - 1)).toBe(false); });
  it('again once the minute is up', () => { expect(referencesDue(false, 1000, 1000 + LOOK_EVERY)).toBe(true); });
});

describe('syncLists, with references on a board', () => {
  const board = { id: 'b', pages: [{ images: [{ id: 'a' }, { id: 'm' }] }] };
  it('leaves references to travel their own way', () => {
    expect(syncLists({ boards: [board], photos: [ref('a'), mine('m')] }).photos).toEqual([{ id: 'm' }]);
  });
  it('keeps the board itself whole', () => { expect(syncLists({ boards: [board], photos: [ref('a')] }).boards).toEqual([board]); });
  it('with only references, no photos', () => { expect(syncLists({ boards: [board], photos: [ref('a')] }).photos).toEqual([]); });
});

describe('referenceMark', () => {
  const lists = { folders: [tag('t'), { id: 'own' }], photos: [ref('a', ['t']), mine('m')] };
  it('stays the same while the references do, whatever else changes', () => {
    expect(referenceMark({ folders: [tag('t'), { id: 'new' }], photos: [ref('a', ['t', 'new'])] })).toBe(referenceMark(lists));
  });
  it('changes with a favorite, a tag, a name, a save or one gone', () => {
    const was = referenceMark(lists);
    const others = [ref('a', ['t'], { favorite: true }), ref('a', []), ref('a', ['t'], { name: 'n' }), ref('a', ['t'], { updatedAt: 'x' })].map((p) => ({ ...lists, photos: [p] }));
    for (const l of [...others, { ...lists, photos: [] }, { ...lists, folders: [tag('t', { name: 'T' })] }]) expect(referenceMark(l)).not.toBe(was);
  });
  it('is empty for none, or bad input', () => { expect(referenceMark(null)).toBe(''); expect(referenceMark({ photos: [mine('m')] })).toBe(''); });
});
