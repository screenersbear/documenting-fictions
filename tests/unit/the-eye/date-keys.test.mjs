// the-eye/components/date-keys.js: a date typed with the keys saves (Rose, 4 Dec).
import { describe, it, expect, vi, afterEach } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/date-keys.js');
const ed = {};
window.EyeParts.addDateKeys(ed);

describe('addDateKeys', () => {
  it('adds its helpers and nothing else', () => {
    expect(Object.keys(ed)).toEqual(['dateKeyStart', 'clearsOnLeave', 'watchDateKeys']);
  });
});

describe('dateKeyStart', () => {
  it('starts an empty field from today on an arrow or a digit', () => {
    expect(ed.dateKeyStart('', 'ArrowUp', false, '2026-12-04')).toBe('2026-12-04');
    expect(ed.dateKeyStart('', 'ArrowDown', false, '2026-12-31')).toBe('2026-12-31');
    expect(ed.dateKeyStart('', '0', false, '2027-01-01')).toBe('2027-01-01');
    expect(ed.dateKeyStart('', '9', undefined, '2026-02-28')).toBe('2026-02-28');
  });
  it('leaves a field that has a date, or a part typed already, as it is', () => {
    expect(ed.dateKeyStart('2026-12-08', 'ArrowUp', false, '2026-12-04')).toBe('');
    expect(ed.dateKeyStart('', 'ArrowUp', true, '2026-12-04')).toBe('');
  });
  it('ignores other keys and a today that is not a day', () => {
    for (const key of ['Tab', 'ArrowLeft', 'ArrowRight', 'Backspace', 'a', '10', '', undefined, null]) expect(ed.dateKeyStart('', key, false, '2026-12-04')).toBe('');
    expect(ed.dateKeyStart('', 'ArrowUp', false, '')).toBe('');
    expect(ed.dateKeyStart('', 'ArrowUp', false, undefined)).toBe('');
    expect(ed.dateKeyStart('', 'ArrowUp', false, '4 Dec')).toBe('');
  });
});

describe('clearsOnLeave', () => {
  it('only for a field left half filled in', () => {
    expect(ed.clearsOnLeave('', true)).toBe(true);
    expect(ed.clearsOnLeave('', false)).toBe(false);
    expect(ed.clearsOnLeave('', undefined)).toBe(false);
    expect(ed.clearsOnLeave('2026-12-08', true)).toBe(false);
  });
});

describe('watchDateKeys', () => {
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });
  const field = (type = 'date', badInput = false) => {
    document.body.innerHTML = `<form><input type="${type}" /></form>`;
    const el = document.querySelector('input');
    if (badInput) Object.defineProperty(el, 'validity', { value: { badInput: true } });
    return el;
  };
  const watched = new Set();
  const watch = () => { if (!watched.has(document)) { ed.watchDateKeys(document); watched.add(document); } };

  it('fills an empty date field with today on the first arrow, and says so', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 4, 23, 30));
    watch();
    const el = field();
    const seen = [];
    document.querySelector('form').addEventListener('input', () => seen.push(el.value));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(el.value).toBe('2026-12-04');
    expect(seen).toEqual(['2026-12-04']);
  });
  it('leaves other fields, other keys and a field with a date alone', () => {
    watch();
    const text = field('text');
    text.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
    expect(text.value).toBe('');
    const el = field();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(el.value).toBe('');
    el.value = '2026-12-08';
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(el.value).toBe('2026-12-08');
  });
  it('clears a half-filled field as you leave it, and only that', () => {
    watch();
    const el = field('date', true);
    const seen = [];
    document.querySelector('form').addEventListener('input', () => seen.push('input'));
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(seen).toEqual(['input']);
    const ok = field();
    ok.value = '2026-12-08';
    ok.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(ok.value).toBe('2026-12-08');
    const text = field('text', true);
    text.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(text.value).toBe('');
  });
});
