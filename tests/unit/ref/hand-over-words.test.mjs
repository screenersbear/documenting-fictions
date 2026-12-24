// What the sheet that hands over finished files says and offers.
import { describe, it, expect } from 'vitest';
import { handOverWords } from '../../../ref/data/hand-over-words.js';

const MB = 1048576;
const words = (more) => handOverWords({ files: 1, bytes: 2.5 * MB, pages: 0, computer: false, share: false, ...more });
const SAVE = { act: 'save', label: 'Save to computer' };
const SHARE = { act: 'share', label: 'Share' };

describe('handOverWords on a computer', () => {
  it('a PDF: Save to computer is the main button, Share beside it', () => {
    expect(words({ pages: 4, computer: true, share: true })).toEqual({ line: '4 pages, 2.5 MB.', buttons: [SHARE, SAVE] });
  });
  it('a browser that cannot share: only Save to computer', () => {
    expect(words({ pages: 1, computer: true })).toEqual({ line: '1 page, 2.5 MB.', buttons: [SAVE] });
  });
  it('several images say they come as one ZIP; one image does not', () => {
    expect(words({ files: 3, computer: true, share: true })).toEqual({ line: '3 images, 2.5 MB. Saved together as one ZIP.', buttons: [SHARE, SAVE] });
    expect(words({ computer: true, share: true }).line).toBe('1 image, 2.5 MB.');
  });
});

describe('handOverWords on a phone', () => {
  it('one button for the share sheet, as before', () => {
    expect(words({ pages: 2, share: true })).toEqual({ line: '2 pages, 2.5 MB.', buttons: [{ act: 'share', label: 'Save or share' }] });
    expect(words({ share: true })).toEqual({ line: '1 image, 2.5 MB.', buttons: [{ act: 'share', label: 'Save it or share' }] });
    expect(words({ files: 2, share: true })).toEqual({ line: '2 images, 2.5 MB.', buttons: [{ act: 'share', label: 'Save all 2 or share' }] });
  });
  it('a download where it cannot share', () => {
    expect(words({}).buttons).toEqual([{ act: 'save', label: 'Download' }]);
    expect(words({ files: 5 })).toEqual({ line: '5 images, 2.5 MB.', buttons: [{ act: 'save', label: 'Download 5 as ZIP' }] });
  });
  it('sizes: nothing at all, and very large', () => {
    expect(words({ bytes: 0 }).line).toBe('1 image, 0.0 MB.');
    expect(words({ files: 200, bytes: 1500 * MB }).line).toBe('200 images, 1500.0 MB.');
  });
});
