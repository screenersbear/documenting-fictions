// the-eye/components/profile-photos.js: who New profile picture? asks about,
// the photo going on every copy of that person, and the sheet's words.
import { describe, it, expect, beforeEach } from 'vitest';

let ed;
beforeEach(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/profile-photos.js?' + Math.random());
  await import('../../../the-eye/components/same-talent.js?' + Math.random());
  ed = {};
  window.EyeParts.addSameTalent(ed);
  window.EyeParts.addProfilePhotos(ed);
});

const june = { id: 't1', name: 'June Park', photo: 'old' };
const leo = { id: 't2', name: 'Leo Grant' };

describe('peopleToAsk', () => {
  it('everyone on the shoot', () => {
    expect(ed.peopleToAsk([june, leo])).toEqual([
      { id: 't1', name: 'June Park', photo: 'old' }, { id: 't2', name: 'Leo Grant', photo: '' },
    ]);
  });
  it('everyone, whatever the finals were tagged with (Starky, 23 Dec: all of them)', () => {
    expect(ed.peopleToAsk([june, leo], ['My work', 'June Park']).map(p => p.id)).toEqual(['t1', 't2']);
    expect(ed.peopleToAsk([june, leo], []).map(p => p.id)).toEqual(['t1', 't2']);
  });
  it('a name is tidied but shown as typed', () => {
    expect(ed.peopleToAsk([{ id: 't9', name: ' Ana  Ruiz ' }])).toEqual([{ id: 't9', name: 'Ana  Ruiz', photo: '' }]);
  });
  it('one person on the shoot', () => {
    expect(ed.peopleToAsk([leo])).toEqual([{ id: 't2', name: 'Leo Grant', photo: '' }]);
  });
  it('each name once; no name, no id or nothing at all is skipped', () => {
    expect(ed.peopleToAsk([june, { id: 't3', name: 'june park ' }, { id: 't4', name: '  ' }, { name: 'No Id' }, null, { id: 't5' }]))
      .toEqual([{ id: 't1', name: 'June Park', photo: 'old' }]);
  });
  it('bad input gives no one', () => {
    expect(ed.peopleToAsk(undefined)).toEqual([]);
    expect(ed.peopleToAsk('June')).toEqual([]);
    expect(ed.peopleToAsk([])).toEqual([]);
  });
});

describe('withPersonPhoto', () => {
  const shoots = () => [
    { id: 's1', talents: [june, leo] },
    { id: 's2', talents: [{ id: 'x9', name: ' JUNE  park', photo: 'older' }, { id: 'x8', name: 'Ana' }] },
    { id: 's3', talents: [{ id: 'y1', name: 'Leo Grant' }] },
    { id: 's4' },
    null,
  ];
  it('the photo goes on the person on every shoot they are on, the rest as they were', () => {
    const before = shoots();
    const { shoots: out, keys } = ed.withPersonPhoto(before, 's1', 't1', 'new');
    expect(keys).toEqual([{ shootId: 's1', talentId: 't1' }, { shootId: 's2', talentId: 'x9' }]);
    expect(out[0].talents).toEqual([{ ...june, photo: 'new' }, leo]);
    expect(out[1].talents).toEqual([{ id: 'x9', name: ' JUNE  park', photo: 'new' }, { id: 'x8', name: 'Ana' }]);
    expect(out[2]).toBe(before[2]);
    expect(out[3]).toBe(before[3]);
    expect(out[4]).toBe(null);
    expect(before[0].talents[0].photo).toBe('old'); // nothing changed in place
  });
  it('a person on one shoot only', () => {
    const { shoots: out, keys } = ed.withPersonPhoto([{ id: 's1', talents: [leo] }], 's1', 't2', 'p');
    expect(keys).toEqual([{ shootId: 's1', talentId: 't2' }]);
    expect(out[0].talents[0]).toEqual({ ...leo, photo: 'p' });
  });
  it('a copy with no id or nothing in its place is left alone', () => {
    const s = [{ id: 's1', talents: [june, null, { name: 'June Park' }] }];
    const { shoots: out, keys } = ed.withPersonPhoto(s, 's1', 't1', 'p');
    expect(keys).toEqual([{ shootId: 's1', talentId: 't1' }]);
    expect(out[0].talents[1]).toBe(null);
    expect(out[0].talents[2]).toEqual({ name: 'June Park' });
  });
  it('nothing changes without the shoot, the person, a name or a photo', () => {
    const s = shoots();
    for (const [shootId, talentId, photo] of [['nope', 't1', 'p'], ['s1', 'nope', 'p'], ['s1', 't1', ''], ['s1', 't1', null], ['s4', 't1', 'p']]) {
      const r = ed.withPersonPhoto(s, shootId, talentId, photo);
      expect(r.shoots).toBe(s);
      expect(r.keys).toEqual([]);
    }
    const nameless = [{ id: 's1', talents: [{ id: 't1', name: '' }] }];
    expect(ed.withPersonPhoto(nameless, 's1', 't1', 'p')).toEqual({ shoots: nameless, keys: [] });
  });
  it('bad input gives no shoots', () => {
    expect(ed.withPersonPhoto(undefined, 's1', 't1', 'p')).toEqual({ shoots: [], keys: [] });
    expect(ed.withPersonPhoto({}, 's1', 't1', 'p')).toEqual({ shoots: [], keys: [] });
  });
});

describe('words', () => {
  it('the line names the person', () => {
    expect(ed.profileLine('June Park')).toBe("Would you like to make one of the images the new profile picture for June Park?");
    expect(ed.profileLine('')).toBe("Would you like to make one of the images the new profile picture for ?");
  });
  it('NOT NOW until a photo has gone on, then DONE', () => {
    expect(ed.profileDoneWords(0)).toBe('Not now');
    expect(ed.profileDoneWords(1)).toBe('Done');
    expect(ed.profileDoneWords(5)).toBe('Done');
  });
});

describe('two people with one name (24 Dec)', () => {
  const alex = (id, h) => ({ id, name: 'Alex Kim', socialHandles: [{ platform: 'instagram', handle: h }] });
  it('are both asked about, and a photo goes only on the one it is of', () => {
    expect(ed.peopleToAsk([alex('a', 'alex.one'), alex('b', 'alex.two')]).map(p => p.id)).toEqual(['a', 'b']);
    const { keys } = ed.withPersonPhoto([{ id: 's1', talents: [alex('a', 'alex.one')] }, { id: 's2', talents: [alex('b', 'alex.two')] }], 's1', 'a', 'new');
    expect(keys).toEqual([{ shootId: 's1', talentId: 'a' }]);
  });
});
