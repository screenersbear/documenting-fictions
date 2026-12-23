// @vitest-environment node
// ref/data/same-tags.js: an own tag with the name of a shared one becomes that one, and db.js moving its photos.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { tagNamed, sameTags, joinedIds } from '../../../ref/data/same-tags.js';

const own = (id, name) => ({ id, name });
const shared = (id, name) => ({ id, name, from: 'references' });

describe('tagNamed', () => {
  it('finds it whatever the case and spaces around it', () => { expect(tagNamed([own('1', 'Dogs'), own('2', ' Cats')], 'cATS ').id).toBe('2'); });
  it('null when none has it, or part of it only', () => { expect(tagNamed([own('1', 'Cats')], 'Cat')).toBe(null); expect(tagNamed([], 'Cats')).toBe(null); });
  it('null for no name, even beside a tag with none', () => { for (const v of ['', '  ', null, undefined]) expect(tagNamed([own('1', '')], v)).toBe(null); });
  it('null for bad input', () => { expect(tagNamed(null, 'Cats')).toBe(null); expect(tagNamed([null], 'Cats')).toBe(null); });
});

describe('sameTags', () => {
  it('an own tag becomes the shared one of its name', () => {
    expect([...sameTags([own('1', 'cats'), own('2', 'Beach'), shared('r1', 'Cats'), shared('r2', 'Dogs')])]).toEqual([['1', 'r1']]);
  });
  it('two own ones of that name both do', () => { expect([...sameTags([own('1', 'Cats'), own('2', 'CATS'), shared('r', 'Cats')])]).toEqual([['1', 'r'], ['2', 'r']]); });
  it('leaves two own, or two shared, of one name alone', () => {
    expect(sameTags([own('1', 'Cats'), own('2', 'Cats')]).size).toBe(0);
    expect(sameTags([shared('1', 'Cats'), shared('2', 'Cats')]).size).toBe(0);
  });
  it('none for none, or bad input', () => { for (const v of [[], null, 'x', [null]]) expect(sameTags(v).size).toBe(0); });
});

describe('joinedIds', () => {
  const joins = new Map([['1', 'r']]);
  it('swaps it, in its place', () => { expect(joinedIds(['0', '1', '2'], joins)).toEqual(['0', 'r', '2']); });
  it('once, when the photo has both', () => { expect(joinedIds(['r', '1'], joins)).toEqual(['r']); });
  it('empty for none, or bad input', () => { expect(joinedIds([], joins)).toEqual([]); expect(joinedIds(null, joins)).toEqual([]); });
});

describe('joinTags', () => {
  let db;
  beforeEach(async () => {
    globalThis.indexedDB = new IDBFactory();
    globalThis.IDBKeyRange = IDBKeyRange;
    vi.resetModules();
    db = await import('../../../ref/data/db.js');
    await db.saveFolder(own('1', 'cats')); await db.saveFolder(shared('r', 'Cats')); await db.saveFolder(own('2', 'Beach'));
    await db.applySynced({ put: { photos: [
      { id: 'mine', folderIds: ['1', '2'], updatedAt: 'old' }, { id: 'refpic-a', from: 'references', folderIds: ['1'], updatedAt: 'old' }, { id: 'other', folderIds: ['2'], updatedAt: 'old' },
    ] }, gone: { folders: [], photos: [] } });
  });
  const photos = async () => Object.fromEntries((await db.listPhotos()).map((p) => [p.id, p]));
  it('moves its photos over, and the tag goes', async () => {
    await db.joinTags(new Map([['1', 'r']]));
    const p = await photos();
    expect([p.mine.folderIds, p['refpic-a'].folderIds, p.other.folderIds]).toEqual([['r', '2'], ['r'], ['2']]);
    expect((await db.listFolders()).map((f) => f.id).sort()).toEqual(['2', 'r']);
  });
  it('only a reference counts as changed', async () => {
    await db.joinTags(new Map([['1', 'r']]));
    const p = await photos();
    expect([p.mine.updatedAt, p.other.updatedAt]).toEqual(['old', 'old']);
    expect(p['refpic-a'].updatedAt).not.toBe('old');
  });
  it('nothing for none', async () => { await db.joinTags(new Map()); expect((await db.listFolders()).length).toBe(3); expect((await photos()).mine.folderIds).toEqual(['1', '2']); });
});
