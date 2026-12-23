// ref/data/reference-packs.js: the packs the references' pictures come in.
import { describe, it, expect } from 'vitest';
import { REF_ID, isReferenceId, packPath, packsWanted, splitPack, strays } from '../../../ref/data/reference-packs.js';

const photo = (id, pack) => ({ id, pack });
const packOf = (list, body, size) => {
  const head = new TextEncoder().encode(typeof list === 'string' ? list : JSON.stringify(list));
  const out = new Uint8Array(4 + head.length + body.length);
  new DataView(out.buffer).setUint32(0, size ?? head.length, true);
  out.set(head, 4);
  out.set(body, 4 + head.length);
  return out;
};
const BAD = "That pack of references can't be read.";

describe('isReferenceId', () => {
  it('by how it starts', () => { expect(isReferenceId(`${REF_ID}a`)).toBe(true); });
  it('not another photo', () => { expect(isReferenceId('5a98-refpic-')).toBe(false); });
  it('not bad input', () => { for (const v of [null, undefined, 5, '']) expect(isReferenceId(v)).toBe(false); });
});

describe('packPath', () => {
  it('names the file and the tag it is under', () => { expect(packPath('ref-library-1/0007')).toBe('packs/0007.bin?ref=ref-library-1'); });
  it('takes dots and more digits', () => { expect(packPath('v1.2/12345')).toBe('packs/12345.bin?ref=v1.2'); });
  it('is empty for anything else', () => {
    for (const v of ['', 'x', '/1', 'a/', 'a/b', 'a b/1', '../x/1', 'a/1/2', 'a/1x', null, undefined, 7]) expect(packPath(v)).toBe('');
  });
});

describe('packsWanted', () => {
  const photos = [photo('a', 't/2'), photo('b', 't/1'), photo('c', 't/1'), photo('d', 't/3')];
  it('each pack once, in order', () => { expect(packsWanted(photos, [])).toEqual(['t/1', 't/2', 't/3']); });
  it('not one whose pictures are all here, but one with any missing', () => { expect(packsWanted(photos, ['a', 'b'])).toEqual(['t/1', 't/3']); });
  it('not a resting one, and at most as many as asked', () => {
    expect(packsWanted(photos, [], ['t/1'])).toEqual(['t/2', 't/3']);
    expect(packsWanted(photos, [], [], 2)).toEqual(['t/1', 't/2']);
  });
  it('matches ids kept as text or numbers', () => { expect(packsWanted([photo(5, 't/1')], ['5'])).toEqual([]); });
  it('none for nothing, no pack, or bad input', () => {
    expect(packsWanted([], [])).toEqual([]);
    expect(packsWanted([null, photo('a'), photo('b', 'odd')], null)).toEqual([]);
    expect(packsWanted('x', [])).toEqual([]);
  });
});

describe('splitPack', () => {
  it('gives each picture its own bytes', () => {
    const got = splitPack(packOf([{ id: 'a', size: 2 }, { id: 9, size: 3 }], new Uint8Array([1, 2, 3, 4, 5])));
    expect(got.map((p) => [p.id, [...p.bytes]])).toEqual([['refpic-a', [1, 2]], ['refpic-9', [3, 4, 5]]]);
    expect(got[0].bytes.buffer.byteLength).toBe(2);
  });
  it('reads a pack that sits inside a bigger buffer', () => {
    const p = packOf([{ id: 'a', size: 1 }], new Uint8Array([7]));
    const big = new Uint8Array(p.length + 5);
    big.set(p, 5);
    expect([...splitPack(big.subarray(5))[0].bytes]).toEqual([7]);
  });
  it('an empty pack is empty', () => { expect(splitPack(packOf([], new Uint8Array()))).toEqual([]); });
  it('throws for one cut short', () => {
    expect(() => splitPack(packOf([{ id: 'a', size: 3 }], new Uint8Array([1, 2])))).toThrow(BAD);
  });
  it('throws for what is not a pack', () => {
    for (const v of [null, 'x', [1, 2, 3, 4, 5], new Uint8Array([1, 0, 0]), new Uint8Array([1, 0, 0, 0]), packOf('{"a":1}', new Uint8Array()), packOf('nope', new Uint8Array())]) expect(() => splitPack(v)).toThrow(BAD);
  });
  it('throws for a list with odd entries', () => {
    for (const one of [null, { size: 1 }, { id: 'a' }, { id: 'a', size: 0 }, { id: 'a', size: -1 }]) expect(() => splitPack(packOf([one], new Uint8Array([1])))).toThrow(BAD);
  });
});

describe('strays', () => {
  it('pictures whose reference is gone', () => { expect(strays(['a'], ['a', 'b'])).toEqual(['b']); });
  it('none when all are known', () => { expect(strays(['c', 'b'], ['c', 'b'])).toEqual([]); });
  it('copes with nothing and bad input', () => { expect(strays(null, null)).toEqual([]); expect(strays([], ['a'])).toEqual(['a']); });
});
