// ref/data/still-coming.js: a board's photos that haven't reached this device.
import { describe, it, expect, vi } from 'vitest';
import { stillComing, comingWords } from '../../../ref/data/still-coming.js';

const here = (...ids) => async (id) => (ids.includes(id) ? { name: id } : undefined);
const board = (...pages) => ({ pages: pages.map((ids) => ({ images: ids.map((id) => id && { id }) })) });

describe('stillComing', () => {
  it('names the photos without a file, over every page', async () => {
    expect(await stillComing(board(['a', 'b'], ['c']), here('b'))).toEqual(['a', 'c']);
  });
  it('names each once, and looks for it once', async () => {
    const get = vi.fn(here());
    expect(await stillComing(board(['a', 'a'], ['a']), get)).toEqual(['a']);
    expect(get).toHaveBeenCalledTimes(1);
  });
  it('is nothing with every photo here, empty places, no pages or no board', async () => {
    expect(await stillComing(board(['a', null, '']), here('a'))).toEqual([]);
    expect(await stillComing({ pages: [null, {}] }, here())).toEqual([]);
    expect(await stillComing({ pages: 'x' }, here())).toEqual([]);
    expect(await stillComing(null, here())).toEqual([]);
  });
});

describe('comingWords', () => {
  it('says one', () => { expect(comingWords(1)).toBe('One photo is still on its way from your other device. Its place would be blank.'); });
  it('says several', () => { expect(comingWords(3)).toMatch(/^3 photos are .* Their places would be blank\.$/); });
  it('says many', () => { expect(comingWords(120)).toMatch(/^120 photos/); });
});
