import { describe, it, expect } from 'vitest';
import { ASK_KEY, askOn, setAsk, shouldAsk, newestFirst, nameList, batchWords, tagsOfBatch, askLine } from '../../../ref/data/new-batch.js';

const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
const open = { on: true, firstVisit: false, handedOff: false, sheetOpen: false, hash: '#/boards' };

describe('askOn and setAsk', () => {
  it('is on until it is turned off, and back on again', () => {
    const s = memory();
    expect(askOn(s)).toBe(true);
    expect(setAsk(s, false)).toBe(true);
    expect(s.m.get(ASK_KEY)).toBe('off');
    expect(askOn(s)).toBe(false);
    expect(setAsk(s, true)).toBe(true);
    expect(s.m.size).toBe(0);
    expect(askOn(s)).toBe(true);
  });
  it('stays on for anything kept that is not off', () => {
    const s = memory(); s.setItem(ASK_KEY, 'on');
    expect(askOn(s)).toBe(true);
    s.setItem(ASK_KEY, '');
    expect(askOn(s)).toBe(true);
  });
  it('stays quiet with no store or one that cannot be read, and says so when it cannot write', () => {
    expect(askOn(null)).toBe(false);
    expect(askOn(undefined)).toBe(false);
    expect(askOn(broken)).toBe(false);
    expect(setAsk(broken, true)).toBe(false);
    expect(setAsk(broken, false)).toBe(false);
    expect(setAsk(null, false)).toBe(false);
  });
});

describe('shouldAsk', () => {
  it('asks on Mood boards, Tags and a tag page', () => {
    expect(shouldAsk(open)).toBe(true);
    expect(shouldAsk({ ...open, hash: '#/folders' })).toBe(true);
    expect(shouldAsk({ ...open, hash: '#/folder/incoming' })).toBe(true);
  });
  it('never asks on the shut book, a board, New board or something odd', () => {
    for (const hash of ['#/', '', undefined, '#', '#/board/abc', '#/new', '#/boardsx', '#/folder']) expect(shouldAsk({ ...open, hash })).toBe(false);
  });
  it('stays away when turned off, on a first visit, when handed off, or over a sheet', () => {
    expect(shouldAsk({ ...open, on: false })).toBe(false);
    expect(shouldAsk({ ...open, firstVisit: true })).toBe(false);
    expect(shouldAsk({ ...open, handedOff: true })).toBe(false);
    expect(shouldAsk({ ...open, sheetOpen: true })).toBe(false);
  });
});

describe('newestFirst', () => {
  const p = (id, createdAt) => ({ id, createdAt });
  it('puts the newest first and keeps n', () => {
    const list = [p('a', '2026-12-01T10:00:00Z'), p('b', '2026-12-04T09:00:00Z'), p('c', '2026-12-02T23:59:59Z')];
    expect(newestFirst(list, 2).map((x) => x.id)).toEqual(['b', 'c']);
    expect(newestFirst(list).map((x) => x.id)).toEqual(['b', 'c', 'a']);
    expect(list.map((x) => x.id)).toEqual(['a', 'b', 'c']); // the list itself is left alone
  });
  it('keeps eight by default, and handles none, one and many', () => {
    expect(newestFirst([])).toEqual([]);
    expect(newestFirst([p('a', '2026-01-01')]).length).toBe(1);
    const many = Array.from({ length: 5000 }, (_, i) => p(String(i), new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString()));
    const got = newestFirst(many);
    expect(got.length).toBe(8);
    expect(got[0].id).toBe('4999');
  });
  it('leaves out what is not a photo and takes odd counts as none', () => {
    expect(newestFirst(null)).toEqual([]);
    expect(newestFirst('x')).toEqual([]);
    expect(newestFirst([null, {}, p('a', 5), p('b', '2026-01-01')]).map((x) => x.id)).toEqual(['b']);
    expect(newestFirst([p('a', '2026-01-01')], 0)).toEqual([]);
    expect(newestFirst([p('a', '2026-01-01')], -3)).toEqual([]);
    expect(newestFirst([p('a', '2026-01-01')], NaN)).toEqual([]);
    expect(newestFirst([p('a', '2026-01-01'), p('b', '2026-01-02')], 1.9).map((x) => x.id)).toEqual(['b']);
  });
});

describe('nameList', () => {
  it('joins one, two and more names', () => {
    expect(nameList(['Portraits'])).toBe('Portraits');
    expect(nameList(['Portraits', 'Golden hour'])).toBe('Portraits and Golden hour');
    expect(nameList(['A', 'B', 'C', 'D'])).toBe('A, B, C and D');
  });
  it('is empty for nothing', () => {
    expect(nameList([])).toBe('');
    expect(nameList(null)).toBe('');
    expect(nameList('Portraits')).toBe('');
  });
  it('drops blank names', () => {
    expect(nameList([' ', null, 'Portraits', undefined, ''])).toBe('Portraits');
    expect(nameList([' A ', 0, 'B'])).toBe('A, 0 and B');
  });
});

describe('batchWords', () => {
  it('says how many and which tags', () => {
    expect(batchWords(12, ['Portraits', 'Golden hour'])).toBe('12 photos tagged Portraits and Golden hour.');
    expect(batchWords(1, ['Portraits'])).toBe('1 photo tagged Portraits.');
  });
  it('says when they are left untagged, and what could not be read', () => {
    expect(batchWords(3, [])).toBe('3 photos in Incoming, not tagged yet.');
    expect(batchWords(3, undefined, 2)).toBe('3 photos in Incoming, not tagged yet. 2 could not be read.');
    expect(batchWords(2, ['A'], 1)).toBe('2 photos tagged A. 1 could not be read.');
  });
  it('says nothing came in for none or bad counts', () => {
    expect(batchWords(0, ['A'])).toBe('Nothing came in.');
    expect(batchWords(0, [], 4)).toBe('Nothing came in. 4 could not be read.');
    expect(batchWords(NaN, [])).toBe('Nothing came in.');
    expect(batchWords(-2, [], -1)).toBe('Nothing came in.');
    expect(batchWords(2.7, [], 'x')).toBe('2 photos in Incoming, not tagged yet.');
  });
});

describe('tagsOfBatch', () => {
  const folders = [{ id: 'f1', name: 'Golden hour' }, { id: 'f2', name: 'Portraits' }, { id: 'f3', name: 'Studio' }];
  it('names every tag any photo in the batch is in, in the list order', () => {
    expect(tagsOfBatch([{ folderIds: ['f2'] }, { folderIds: ['f1', 'f2'] }], folders)).toEqual(['Golden hour', 'Portraits']);
  });
  it('is empty for an untagged batch or no batch', () => {
    expect(tagsOfBatch([{ folderIds: [] }], folders)).toEqual([]);
    expect(tagsOfBatch([], folders)).toEqual([]);
    expect(tagsOfBatch(null, folders)).toEqual([]);
  });
  it('skips tags that are gone and odd records', () => {
    expect(tagsOfBatch([{ folderIds: ['gone', 'f3'] }, null, {}], folders)).toEqual(['Studio']);
    expect(tagsOfBatch([{ folderIds: ['f1'] }], null)).toEqual([]);
    expect(tagsOfBatch([{ folderIds: ['f1'] }], [null, { id: 'f1', name: 'A' }])).toEqual(['A']);
  });
});

describe('askLine', () => {
  it('says how many are in so far', () => {
    expect(askLine(1)).toMatch(/^1 photo in Ref so far\. Pick a batch/);
    expect(askLine(12500)).toMatch(/^12,500 photos in Ref so far\./);
  });
  it('leaves the count out with none', () => {
    expect(askLine(0)).toBe('Pick a batch from your photos and tag it as it comes in. Then add another batch for the next tag.');
  });
  it('takes bad counts as none', () => {
    expect(askLine(-1)).toBe(askLine(0));
    expect(askLine(NaN)).toBe(askLine(0));
    expect(askLine('7')).toBe(askLine(0));
    expect(askLine(2.5)).toMatch(/^2 photos in Ref/);
  });
});
