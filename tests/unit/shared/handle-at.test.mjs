// shared/data/handle-at.js: the @ at the start of every social handle field
// (Starky, 18 Dec 2026; window.DFHandleAt).
import { describe, it, expect, beforeEach, vi } from 'vitest';

let H;
beforeEach(async () => {
  vi.resetModules();
  delete window.DFHandleAt;
  await import('../../../shared/data/handle-at.js');
  H = window.DFHandleAt;
});

describe('withAt', () => {
  it('puts an @ in front of a handle typed without one', () => {
    expect(H.withAt('june', 4)).toEqual({ value: '@june', caret: 5 });
  });
  it('keeps a handle that already has its @ as it is', () => {
    expect(H.withAt('@june.park', 3)).toEqual({ value: '@june.park', caret: 3 });
  });
  it('is just the @ for an empty field, with the cursor after it', () => {
    expect(H.withAt('', 0)).toEqual({ value: '@', caret: 1 });
    expect(H.withAt('@', 1)).toEqual({ value: '@', caret: 1 });
  });
  it('puts the @ back when it was deleted, the cursor staying after it', () => {
    expect(H.withAt('june', 0)).toEqual({ value: '@june', caret: 1 });
  });
  it('takes out a second @ (pasted "@june" after the @)', () => {
    expect(H.withAt('@@june', 6)).toEqual({ value: '@june', caret: 5 });
  });
  it('takes out spaces, the cursor moving with the letters', () => {
    expect(H.withAt(' @ ju ne ', 5)).toEqual({ value: '@june', caret: 3 });
  });
  it('moves letters typed in front of the @ behind it', () => {
    expect(H.withAt('x@june', 1)).toEqual({ value: '@xjune', caret: 2 });
  });
  it('treats a missing or wrong cursor as the end of the text', () => {
    expect(H.withAt('june')).toEqual({ value: '@june', caret: 5 });
    expect(H.withAt('june', null)).toEqual({ value: '@june', caret: 5 });
    expect(H.withAt('june', 1.5)).toEqual({ value: '@june', caret: 5 });
  });
  it('keeps a cursor past either end inside the text', () => {
    expect(H.withAt('june', 99)).toEqual({ value: '@june', caret: 5 });
    expect(H.withAt('june', -3)).toEqual({ value: '@june', caret: 1 });
  });
  it('is just the @ for anything that is not text', () => {
    for (const x of [undefined, null, 42, {}, ['june']]) expect(H.withAt(x, 0)).toEqual({ value: '@', caret: 1 });
  });
  it('keeps a long handle whole', () => {
    const long = 'a'.repeat(500);
    expect(H.withAt(long, 500)).toEqual({ value: `@${long}`, caret: 501 });
  });
  it('takes out tabs and line breaks too', () => {
    expect(H.withAt('@ju\tne\n', 8)).toEqual({ value: '@june', caret: 5 });
  });
});

describe('caretIn', () => {
  it('leaves a cursor that is after the @ where it is', () => {
    expect(H.caretIn('@june', 3)).toBe(3);
    expect(H.caretIn('@june', 5)).toBe(5);
  });
  it('moves a cursor before the @ to just after it', () => {
    expect(H.caretIn('@june', 0)).toBe(1);
    expect(H.caretIn('@june', -2)).toBe(1);
  });
  it('keeps a cursor past the end at the end', () => {
    expect(H.caretIn('@june', 9)).toBe(5);
  });
  it('is just after the @ for no cursor, or an empty field', () => {
    expect(H.caretIn('@june')).toBe(1);
    expect(H.caretIn('@june', 2.5)).toBe(1);
    expect(H.caretIn('', 0)).toBe(1);
    expect(H.caretIn(undefined, 4)).toBe(1);
    expect(H.caretIn('@', 1)).toBe(1);
  });
});

describe('withAt with a profile link pasted in', () => {
  it("turns an Instagram link into its handle, the cursor at the end", () => {
    expect(H.withAt('@https://www.instagram.com/june.park/?igsh=abc', 3)).toEqual({ value: '@june.park', caret: 10 });
  });
  it("turns a TikTok link (with its @) into its handle", () => {
    expect(H.withAt('tiktok.com/@june.dances', 0)).toEqual({ value: '@june.dances', caret: 12 });
  });
  it('leaves other links as typed, less any @ or space', () => {
    expect(H.withAt('@june.com/x y', 13)).toEqual({ value: '@june.com/xy', caret: 12 });
  });
});
