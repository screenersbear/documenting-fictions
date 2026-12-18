// shared/df-data.js: The Eye's data read from where it keeps it (eyeState,
// and eyeShootName, how it names a shoot).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadDFData } from './_env.mjs';

let D;
const NOW = new Date(2026, 10, 12, 10, 0, 0).getTime();
beforeEach(async () => {
  D = await loadDFData();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const setState = (st) => localStorage.setItem('dailies_state_v1', JSON.stringify(st));

describe('eyeState', () => {
  it("reads The Eye's state from localStorage", () => {
    setState({ shoots: [{ id: 1 }], titleDisplayMode: 'title' });
    expect(D.eyeState()).toEqual({ shoots: [{ id: 1 }], titleDisplayMode: 'title' });
  });
  it('is null when there is none, or it is empty', () => {
    expect(D.eyeState()).toBeNull();
    localStorage.setItem('dailies_state_v1', '');
    expect(D.eyeState()).toBeNull();
  });
  it('is null when it is not JSON', () => {
    localStorage.setItem('dailies_state_v1', '{not json');
    expect(D.eyeState()).toBeNull();
  });
  it('is null when localStorage cannot be read (private mode)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied'); });
    expect(D.eyeState()).toBeNull();
  });
});

describe('eyeShootName', () => {
  const s = { title: 'Rooftop', talents: [{ name: '' }, { name: '  ' }, { name: 'Ana' }, { name: 'Bo' }] };
  it('shows the first talent with a name, then the title', () => {
    expect(D.eyeShootName(s)).toBe('Ana');
    expect(D.eyeShootName({ title: 'Rooftop', talents: [] })).toBe('Rooftop');
    expect(D.eyeShootName({ title: 'Rooftop' })).toBe('Rooftop');
  });
  it("shows the title first in The Eye's title mode", () => {
    expect(D.eyeShootName(s, 'title')).toBe('Rooftop');
    expect(D.eyeShootName({ talents: [{ name: 'Ana' }] }, 'title')).toBe('Ana');
    expect(D.eyeShootName(s, 'talent')).toBe('Ana');
  });
  it('is Untitled shoot with neither', () => {
    expect(D.eyeShootName({})).toBe('Untitled shoot');
    expect(D.eyeShootName({ title: '', talents: [{ name: ' ' }] }, 'title')).toBe('Untitled shoot');
    expect(D.eyeShootName({ talents: [{}] })).toBe('Untitled shoot');
  });
});

// The elevator pitch, shown read only on the mood board, in Shoot mode and
// on the layout (Starky, 18 Dec).
describe('eyePitch', () => {
  it("gives the shoot's pitch on one line, trimmed", () => {
    expect(D.eyePitch({ elevatorPitch: '  A boxer\n waiting   for the bell ' })).toBe('A boxer waiting for the bell');
    expect(D.eyePitch({ elevatorPitch: 'x' })).toBe('x');
  });
  it('is empty with no pitch, a blank one or one that is not words', () => {
    expect(D.eyePitch({ elevatorPitch: '' })).toBe('');
    expect(D.eyePitch({ elevatorPitch: ' \n\t ' })).toBe('');
    expect(D.eyePitch({ elevatorPitch: 42 })).toBe('');
    expect(D.eyePitch({})).toBe('');
    expect(D.eyePitch(null)).toBe('');
    expect(D.eyePitch(undefined)).toBe('');
  });
  it('keeps a long pitch whole', () => {
    const long = 'a'.repeat(150);
    expect(D.eyePitch({ elevatorPitch: long })).toBe(long);
  });
});

describe('eyePitchOf', () => {
  const shoots = [
    { id: 'old', date: '2026-01-05', elevatorPitch: 'The old one' },
    { id: 'new', date: '2026-12-20', elevatorPitch: '  The new one ' },
    { id: 'mid', date: '2026-06-01', elevatorPitch: 'The middle one' },
    { id: 'none', date: '2027-01-01', elevatorPitch: '   ' },
    { id: 'undated', elevatorPitch: 'No date yet' },
    null,
  ];
  it('gives the shoot it was opened from first, when it has a pitch', () => {
    setState({ shoots });
    expect(D.eyePitchOf(['old', 'new'], 'old')).toBe('The old one');
    expect(D.eyePitchOf([], 'mid')).toBe('The middle one');
  });
  it('else the latest dated shoot of the rest with a pitch', () => {
    setState({ shoots });
    expect(D.eyePitchOf(['old', 'new', 'mid', 'none'], 'none')).toBe('The new one');
    expect(D.eyePitchOf(['old', 'mid'])).toBe('The middle one');
    expect(D.eyePitchOf(['mid', 'old'], 'missing')).toBe('The middle one');
    expect(D.eyePitchOf(['undated', 'old'])).toBe('The old one');
    expect(D.eyePitchOf(['undated'])).toBe('No date yet');
  });
  it('is empty when none of them has a pitch', () => {
    setState({ shoots });
    expect(D.eyePitchOf(['none'])).toBe('');
    expect(D.eyePitchOf([])).toBe('');
    expect(D.eyePitchOf(undefined)).toBe('');
    expect(D.eyePitchOf(['gone'], 'gone')).toBe('');
  });
  it("is empty when The Eye has nothing saved, or its shoots aren't a list", () => {
    expect(D.eyePitchOf(['new'], 'new')).toBe('');
    setState({ shoots: 'oops' });
    expect(D.eyePitchOf(['new'], 'new')).toBe('');
    setState({});
    expect(D.eyePitchOf(['new'])).toBe('');
  });
});
