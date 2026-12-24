// the-eye/components/pdf-letters.js: what a PDF's own typeface can print.
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

let ed;
beforeAll(async () => { await import('../../../the-eye/components/pdf-letters.js'); });
beforeEach(() => { ed = { showToast: vi.fn() }; window.EyeParts.addPdfLetters(ed); });
const said = (t) => ed.pdfLetters(t);

describe('pdfLetters', () => {
  it('leaves Western European words as they are', () => {
    for (const t of ['Ana Rivera', 'José Muñoz, Zoë', 'Šárka Žižka'.slice(0, 1), '• 9am – 5pm… “ok”', 'a\nb\tc', '€40']) expect(said(t)).toEqual({ text: t, lost: false });
  });
  it('writes other letters as their plain ones', () => {
    expect(said('Łukasz Wałęsa')).toEqual({ text: 'Lukasz Walesa', lost: false });
    expect(said('Ayşe Yıldız, Đorđe, Nguyễn').text).toBe('Ayse Yildiz, Dorde, Nguyen');
    expect(said('ﬁnal').text).toBe('final');
    expect(said('one\u2009two').text).toBe('one two');
    expect(said('José').text).toBe('José'); // the accent typed apart
  });
  it('leaves emoji out, with nothing lost', () => {
    expect(said('Beach day 🌊👩🏽‍🎤 yes')).toEqual({ text: 'Beach day  yes', lost: false });
    expect(said('🇺🇸 1️⃣')).toEqual({ text: ' 1', lost: false });
  });
  it('puts ? for a letter with no plain one, and says so', () => {
    expect(said('山田 Yuki')).toEqual({ text: '?? Yuki', lost: true });
  });
  it('takes nothing and a number', () => {
    expect(said('')).toEqual({ text: '', lost: false });
    expect(said(null).text).toBe('');
    expect(said(undefined).text).toBe('');
    expect(said(12).text).toBe('12');
  });
});

describe('plainLetters', () => {
  const pdf = () => ({ text: vi.fn(), splitTextToSize: vi.fn((t) => [t]), getTextWidth: vi.fn(() => 7) });
  it('puts every word written or measured through it, and hands the rest on', () => {
    const doc = pdf();
    const { text } = doc;
    expect(ed.plainLetters(doc)).toBe(doc);
    doc.text('Łukasz', 1, 2, { maxWidth: 3 });
    expect(text).toHaveBeenCalledWith('Lukasz', 1, 2, { maxWidth: 3 });
    doc.text(['ş', 'ok'], 1, 2);
    expect(text).toHaveBeenCalledWith(['s', 'ok'], 1, 2);
    expect(doc.splitTextToSize('ğ', 50)).toEqual(['g']);
    expect(doc.getTextWidth('ğ')).toBe(7);
    expect(ed.showToast).not.toHaveBeenCalled();
  });
  it('says once that some letters are missing', () => {
    const doc = ed.plainLetters(pdf());
    doc.text('山', 1, 1);
    doc.text('田', 1, 1);
    expect(ed.showToast).toHaveBeenCalledTimes(1);
  });
  it('says nothing for an empty line', () => {
    const doc = ed.plainLetters(pdf());
    doc.text('', 1, 1);
    expect(ed.showToast).not.toHaveBeenCalled();
  });
});
