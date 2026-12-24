// the-eye/components/same-talent.js: whether two talents are one person (24
// Dec): by handle first, then by name, unless their handles say no.
import { describe, it, expect, beforeEach } from 'vitest';

let ed;
beforeEach(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/same-talent.js?' + Math.random());
  ed = {};
  window.EyeParts.addSameTalent(ed);
});
const who = (name, instagram, tiktok) => ({ name, socialHandles: [instagram && { platform: 'instagram', handle: instagram }, tiktok && { platform: 'tiktok', handle: tiktok }].filter(Boolean) });

it('keeps the parts already there', async () => {
  window.EyeParts.other = 1;
  await import('../../../the-eye/components/same-talent.js?again');
  expect(window.EyeParts.other).toBe(1);
  expect(Object.keys(ed)).toEqual(['sameTalent', 'sameNamed', 'copiesOf']);
});

describe('sameNamed', () => {
  it('is the same name, however it was typed, when no handle says no', () => {
    expect(ed.sameNamed(who('Alex Kim'), who(' alex   KIM '))).toBe(true);
    expect(ed.sameNamed(who('Alex Kim', 'alex.one'), who('Alex Kim'))).toBe(true);
    expect(ed.sameNamed(who('Alex Kim', 'alex.one'), who('Alex Kim', '', 'alex.tt'))).toBe(true); // nothing to compare
  });
  it('is not two different handles on one platform, unless another is the same', () => {
    expect(ed.sameNamed(who('Alex Kim', 'alex.one'), who('Alex Kim', 'alex.two'))).toBe(false);
    expect(ed.sameNamed(who('Alex Kim', '', 'one'), who('Alex Kim', '', 'two'))).toBe(false);
    expect(ed.sameNamed(who('Alex Kim', 'old', 'tt'), who('Alex Kim', 'new', 'tt'))).toBe(true);
  });
  it('is never another name, even with the same handle, or no name', () => {
    expect(ed.sameNamed(who('Alex', 'x'), who('Bo', 'x'))).toBe(false);
    expect(ed.sameNamed(who(''), who(''))).toBe(false);
    expect(ed.sameNamed(null, undefined)).toBe(false);
    expect(ed.sameNamed({ name: 4 }, { name: 4 })).toBe(false);
  });
});

describe('sameTalent', () => {
  it('is the same handle, whatever the name', () => {
    expect(ed.sameTalent(who('Alex', 'alex.one'), who('Alexandra Kim', '@Alex.One'))).toBe(true);
    expect(ed.sameTalent(who('Alex', '', 'tt'), who('Bo', '', 'TT'))).toBe(true);
    expect(ed.sameTalent(who('Alex', 'alex.one'), who('Bo', 'https://www.instagram.com/alex.one/?hl=en'))).toBe(true);
    expect(ed.sameTalent({ socialHandles: [{ handle: 'x' }] }, who('', 'x'))).toBe(true); // no platform: Instagram
  });
  it('is the same name too, not one with another handle', () => {
    expect(ed.sameTalent(who('Alex Kim'), who('Alex Kim', 'alex.one'))).toBe(true);
    expect(ed.sameTalent(who('Alex Kim', 'alex.two'), who('Alex Kim', 'alex.one'))).toBe(false);
    expect(ed.sameTalent(who('Alex', 'x'), who('Bo', '', 'x'))).toBe(false); // the same word on another platform
  });
  it('is no one for nothing, or handles that are not', () => {
    expect(ed.sameTalent(null, null)).toBe(false);
    expect(ed.sameTalent({}, {})).toBe(false);
    expect(ed.sameTalent({ name: 'A', socialHandles: 'x' }, { name: 'B', socialHandles: [null, { platform: 'instagram', handle: 7 }] })).toBe(false);
    expect(ed.sameTalent(who('A', '@'), who('B', ' '))).toBe(false);
  });
});

describe('copiesOf', () => {
  const [one, two, none, bo] = [who('Alex Kim', 'alex.one'), who('Alex Kim', 'alex.two'), who('Alex Kim'), who('Bo')];
  it('is every copy of them, with their handle or none', () => {
    expect(ed.copiesOf([one, two, none, bo], one)).toEqual([one, none]);
    expect(ed.copiesOf([one, none], none)).toEqual([one, none]);
  });
  it('with no handle, changes neither of two people of that name', () => {
    expect(ed.copiesOf([one, two, none], none)).toEqual([none]);
    expect(ed.copiesOf([one, two], none)).toEqual([]);
  });
  it('is no one for nobody', () => {
    expect(ed.copiesOf([], one)).toEqual([]);
    expect(ed.copiesOf([one], who(''))).toEqual([]);
    expect(ed.copiesOf([null], one)).toEqual([]);
  });
});

it('a handle is the same with spaces, two @s, no https, or a link with more after it', () => {
  const same = (a, b) => ed.sameTalent(who('Alex Kim', a), who('Al K', b));
  for (const typed of [' alex.one ', '@@alex.one', 'instagram.com/alex.one', 'www.instagram.com/alex.one', 'http://instagram.com/alex.one', 'https://www.instagram.com/alex.one/reels/?hl=en']) {
    expect(same(typed, 'alex.one')).toBe(true);
  }
  expect(same('alex.one', 'alex.two')).toBe(false);
  expect(same('my instagram.com/alex.one', 'alex.one')).toBe(false);
});
it('a handle with no platform said is an Instagram one, not a TikTok one', () => {
  const bareOne = { name: 'Al K', socialHandles: [{ handle: 'alex.one' }] };
  expect(ed.sameTalent(bareOne, who('Alex Kim', 'alex.one'))).toBe(true);
  expect(ed.sameTalent(bareOne, who('Alex Kim', '', 'alex.one'))).toBe(false);
});
