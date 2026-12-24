// the-eye/components/rounds-match.js: who in Rounds a talent is.
import { describe, it, expect } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/rounds-match.js');

const ed = {};
window.EyeParts.addRoundsMatch(ed);
const { roundsMatches } = ed;

const dana = { id: 'p1', name: 'Dana Ruiz', instagram: 'dana.shoots' };
const otherDana = { id: 'p2', name: 'dana  ruiz', instagram: '' };
const sam = { id: 'p3', name: 'Sam Lee', instagram: 'samlee' };
const people = [dana, otherDana, sam];
const ig = handle => [{ platform: 'instagram', handle }];

describe('roundsMatches', () => {
  it('matches a name however it was typed', () => {
    expect(roundsMatches(people, { name: '  DANA ruiz ' }).map(p => p.id)).toEqual(['p1', 'p2']);
  });
  it('puts the same Instagram handle first, and lists them once', () => {
    expect(roundsMatches(people, { name: 'Dana Ruiz', socialHandles: ig('@Dana.Shoots') }).map(p => p.id)).toEqual(['p1', 'p2']);
    expect(roundsMatches(people, { name: 'Sammy', socialHandles: ig('https://instagram.com/samlee/') }).map(p => p.id)).toEqual(['p3']);
  });
  it('a TikTok handle is not an Instagram one', () => {
    expect(roundsMatches(people, { name: 'Someone', socialHandles: [{ platform: 'tiktok', handle: 'samlee' }] })).toEqual([]);
  });
  it('a handle with no platform is read as Instagram', () => {
    expect(roundsMatches(people, { name: '', socialHandles: [{ handle: 'samlee' }] }).map(p => p.id)).toEqual(['p3']);
  });
  it('no one when nothing matches, or nothing is given', () => {
    expect(roundsMatches(people, { name: 'Nobody' })).toEqual([]);
    expect(roundsMatches(people, { name: '', socialHandles: [] })).toEqual([]);
    expect(roundsMatches([], { name: 'Dana Ruiz' })).toEqual([]);
  });
  it('bad input', () => {
    expect(roundsMatches(null, { name: 'Dana Ruiz' })).toEqual([]);
    expect(roundsMatches(people, null)).toEqual([]);
    expect(roundsMatches([null, { name: 'Dana Ruiz' }, { id: '', name: 'Dana Ruiz' }], { name: 'Dana Ruiz' })).toEqual([]);
    expect(roundsMatches(people, { name: 42, socialHandles: 'x' })).toEqual([]);
    expect(roundsMatches(people, { name: 'Sam Lee', socialHandles: [null, { platform: 'instagram', handle: 7 }] }).map(p => p.id)).toEqual(['p3']);
  });
});

describe('someone else with the same name (24 Dec)', () => {
  it('is left out when both have a handle and they differ', () => {
    const two = [{ id: 'a', name: 'Alex Kim', instagram: 'alex.one' }, { id: 'b', name: 'Alex Kim', instagram: '' }];
    expect(roundsMatches(two, { name: 'Alex Kim', socialHandles: ig('alex.two') }).map(p => p.id)).toEqual(['b']);
    expect(roundsMatches(two, { name: 'Alex Kim' }).map(p => p.id)).toEqual(['a', 'b']);
  });
});
