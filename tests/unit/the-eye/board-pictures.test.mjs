// the-eye/components/board-pictures.js: every picture on a shoot's mood board,
// Ref's pages first, for SHARE and the call sheet PDF (Starky, 7 Dec).
import { describe, it, expect, beforeAll, vi } from 'vitest';

let add;
beforeAll(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/board-pictures.js');
  add = window.EyeParts.addBoardPictures;
});
function app(extra = {}) {
  const ed = { idbGetImages: vi.fn(async () => []), ...extra };
  add(ed);
  return ed;
}

describe('addBoardPictures', () => {
  it('adds the three helpers', () => {
    const ed = {};
    add(ed);
    expect(Object.keys(ed)).toEqual(['boardPictureSrcs', 'moodboardPictures', 'boardPicturesKey']);
  });
  it('keeps the parts already on window.EyeParts', async () => {
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/board-pictures.js');
    expect(window.EyeParts.other).toBe(1);
    expect(typeof window.EyeParts.addBoardPictures).toBe('function');
  });
});

describe('boardPictureSrcs', () => {
  const boardPictureSrcs = (...a) => app().boardPictureSrcs(...a);
  it("puts Ref's pages first, then the board's own photos", () => {
    expect(boardPictureSrcs([{ pages: ['blob:a', 'blob:b'] }, { pages: ['blob:c'] }], [{ src: 'data:1' }, { src: 'data:2' }]))
      .toEqual(['blob:a', 'blob:b', 'blob:c', 'data:1', 'data:2']);
  });
  it('is empty with nothing on the board', () => {
    expect(boardPictureSrcs([], [])).toEqual([]);
    expect(boardPictureSrcs(undefined, null)).toEqual([]);
  });
  it('takes one picture', () => {
    expect(boardPictureSrcs([], [{ src: 'data:1' }])).toEqual(['data:1']);
    expect(boardPictureSrcs([{ pages: ['blob:a'] }], [])).toEqual(['blob:a']);
  });
  it('leaves out boards and photos with no picture', () => {
    expect(boardPictureSrcs([null, {}, { pages: 'x' }, { pages: ['', 'blob:a', 7] }], [null, {}, { src: '' }, { src: 3 }, { src: 'data:1' }]))
      .toEqual(['blob:a', 'data:1']);
  });
  it('keeps a large board in order', () => {
    const own = Array.from({ length: 500 }, (_, i) => ({ src: `data:${i}` }));
    const out = boardPictureSrcs([{ pages: ['blob:p'] }], own);
    expect(out).toHaveLength(501);
    expect(out[0]).toBe('blob:p');
    expect(out[500]).toBe('data:499');
  });
});

describe('moodboardPictures', () => {
  it("brings Ref's boards and the board's own photos, with the addresses to let go of", async () => {
    const refBoardsFor = vi.fn(async (id, urls) => { urls.push('blob:a'); return [{ pages: ['blob:a'] }]; });
    const ed = app({ refApi: {}, refBoardsFor, idbGetImages: vi.fn(async () => [{ src: 'data:1' }]) });
    expect(await ed.moodboardPictures('s1')).toEqual({ srcs: ['blob:a', 'data:1'], urls: ['blob:a'] });
    expect(refBoardsFor.mock.calls[0][0]).toBe('s1');
    expect(ed.idbGetImages).toHaveBeenCalledWith('s1');
  });
  it('without Ref, only the own photos', async () => {
    const refBoardsFor = vi.fn();
    const ed = app({ refApi: null, refBoardsFor, idbGetImages: vi.fn(async () => [{ src: 'data:1' }]) });
    expect(await ed.moodboardPictures('s1')).toEqual({ srcs: ['data:1'], urls: [] });
    expect(refBoardsFor).not.toHaveBeenCalled();
  });
  it("when Ref can't be read, still the own photos", async () => {
    const ed = app({ refApi: {}, refBoardsFor: vi.fn(async () => { throw new Error('no'); }), idbGetImages: vi.fn(async () => [{ src: 'data:1' }]) });
    expect(await ed.moodboardPictures('s1')).toEqual({ srcs: ['data:1'], urls: [] });
  });
  it("throws when the board's own photos can't be read", async () => {
    const ed = app({ refApi: null, idbGetImages: vi.fn(async () => { throw new Error('idb'); }) });
    await expect(ed.moodboardPictures('s1')).rejects.toThrow('idb');
  });
});

describe('boardPicturesKey', () => {
  it("is '' without Ref", async () => {
    expect(await app({ refApi: null }).boardPicturesKey('s1')).toBe('');
  });
  it("names each board sent to the shoot and when it changed", async () => {
    const linksWhere = vi.fn(async () => [{ id: 'l1', updatedAt: '2026-12-07T10:00:00Z' }, { id: 'l2' }]);
    const ed = app({ refApi: { linksWhere } });
    expect(await ed.boardPicturesKey('s1')).toBe('l1@2026-12-07T10:00:00Z|l2@');
    expect(linksWhere).toHaveBeenCalledWith({ toApp: 'the-eye', type: 'moodboard', toId: 's1' });
  });
  it('changes when a board changes', async () => {
    let at = 'a';
    const ed = app({ refApi: { linksWhere: async () => [{ id: 'l1', updatedAt: at }] } });
    const before = await ed.boardPicturesKey('s1');
    at = 'b';
    expect(await ed.boardPicturesKey('s1')).not.toBe(before);
  });
  it("is '' with no boards, or when Ref can't be read", async () => {
    expect(await app({ refApi: { linksWhere: async () => [] } }).boardPicturesKey('s1')).toBe('');
    expect(await app({ refApi: { linksWhere: async () => { throw new Error('no'); } } }).boardPicturesKey('s1')).toBe('');
  });
});
