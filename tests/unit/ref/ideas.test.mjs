// ref/data/ideas.js: Ideas (Starky, 10 Dec), shots he wants to try, as words and lists.
import { describe, it, expect } from 'vitest';
import { KINDS, kindName, newIdea, cleanIdea, ideaLists, ideaPhotoIds, withPhotos, withoutPhoto, withBoard, ownShoot, triedOn, splitTried, finalsKey, examplesOf } from '../../../ref/data/ideas.js';

describe('KINDS and kindName', () => {
  it('are Technique, Prop and Concept, in that order', () => {
    expect(KINDS.map((k) => [k.key, k.name])).toEqual([['technique', 'Technique'], ['prop', 'Prop'], ['concept', 'Concept']]);
  });
  it('names each kind', () => {
    expect(kindName('technique')).toBe('Technique');
    expect(kindName('prop')).toBe('Prop');
    expect(kindName('concept')).toBe('Concept');
  });
  it('is empty for no kind or one it does not know', () => {
    expect(kindName('')).toBe('');
    expect(kindName(undefined)).toBe('');
    expect(kindName('Prop')).toBe('');
    expect(kindName('toString')).toBe('');
  });
});

describe('newIdea', () => {
  it('keeps the name and kind given', () => {
    expect(newIdea('  Gel light  ', 'technique')).toEqual({ name: 'Gel light', kind: 'technique', note: '', photoIds: [], boardIds: [], putAway: false });
  });
  it('calls an idea with no name New idea', () => {
    expect(newIdea('   ').name).toBe('New idea');
    expect(newIdea(undefined).name).toBe('New idea');
    expect(newIdea(5).name).toBe('New idea');
  });
  it('leaves out a kind it does not know', () => {
    expect(newIdea('A', 'lens').kind).toBe('');
    expect(newIdea('A').kind).toBe('');
  });
});

describe('cleanIdea', () => {
  it('keeps a good idea as it is', () => {
    const i = { id: 'i1', name: 'Mirror', kind: 'prop', note: 'n', photoIds: ['a'], boardIds: ['b'], putAway: true, updatedAt: 'x' };
    expect(cleanIdea(i)).toEqual(i);
  });
  it('fills in what is missing or odd', () => {
    expect(cleanIdea({ id: 'i', name: ' ', kind: 'nope', note: 3, photoIds: 'a', boardIds: null, putAway: 'yes' }))
      .toEqual({ id: 'i', name: 'New idea', kind: '', note: '', photoIds: [], boardIds: [], putAway: false });
  });
  it('makes something of nothing', () => {
    expect(cleanIdea(null)).toEqual({ name: 'New idea', kind: '', note: '', photoIds: [], boardIds: [], putAway: false });
    expect(cleanIdea('x').name).toBe('New idea');
  });
  it('keeps each photo once, as text, and drops empty ones', () => {
    expect(cleanIdea({ photoIds: ['a', 'a', '', '  ', null, 'b'] }).photoIds).toEqual(['a', 'b']);
    expect(cleanIdea({ boardIds: ['b1', 'b1'] }).boardIds).toEqual(['b1']);
  });
});

describe('ideaLists', () => {
  const ideas = [
    { id: 'a', name: 'A', updatedAt: '2026-12-01' },
    { id: 'b', name: 'B', updatedAt: '2026-12-03', putAway: true },
    { id: 'c', name: 'C', updatedAt: '2026-12-02' },
    { id: 'd', name: 'D' },
  ];
  it('splits them into ones to try and ones put away, newest change first', () => {
    const { out, away } = ideaLists(ideas);
    expect(out.map((i) => i.id)).toEqual(['c', 'a', 'd']);
    expect(away.map((i) => i.id)).toEqual(['b']);
  });
  it('leaves out records with no id', () => {
    expect(ideaLists([null, { name: 'x' }, { id: ' ' }, { id: 'ok' }]).out.map((i) => i.id)).toEqual(['ok']);
  });
  it('is two empty lists for none, or anything else', () => {
    expect(ideaLists([])).toEqual({ out: [], away: [] });
    expect(ideaLists(undefined)).toEqual({ out: [], away: [] });
  });
  it('cleans each one', () => {
    expect(ideaLists([{ id: 'x' }]).out[0].name).toBe('New idea');
  });
});

describe('ideaPhotoIds', () => {
  it('every photo on any idea, once', () => {
    expect([...ideaPhotoIds([{ photoIds: ['a', 'b'] }, { photoIds: ['b', 'c'] }])]).toEqual(['a', 'b', 'c']);
  });
  it('none for ideas with no photos', () => {
    expect([...ideaPhotoIds([{}, null, { photoIds: [] }])]).toEqual([]);
  });
  it('none for nothing', () => {
    expect([...ideaPhotoIds(undefined)]).toEqual([]);
  });
});

describe('withPhotos, withoutPhoto and withBoard', () => {
  const idea = { id: 'i', photoIds: ['a'], boardIds: ['b1'] };
  it('adds photos at the end, each once', () => {
    expect(withPhotos(idea, ['b', 'a', 'c']).photoIds).toEqual(['a', 'b', 'c']);
    expect(idea.photoIds).toEqual(['a']);
  });
  it('adds to an idea with none yet, and nothing for nothing', () => {
    expect(withPhotos({ id: 'i' }, ['x']).photoIds).toEqual(['x']);
    expect(withPhotos(idea, undefined).photoIds).toEqual(['a']);
  });
  it('takes one photo off', () => {
    expect(withoutPhoto({ photoIds: ['a', 'b'] }, 'a').photoIds).toEqual(['b']);
    expect(withoutPhoto({ photoIds: ['a'] }, 'z').photoIds).toEqual(['a']);
    expect(withoutPhoto({}, 'a').photoIds).toEqual([]);
  });
  it('remembers a board once', () => {
    expect(withBoard(idea, 'b2').boardIds).toEqual(['b1', 'b2']);
    expect(withBoard(idea, 'b1').boardIds).toEqual(['b1']);
    expect(withBoard({}, 'b3').boardIds).toEqual(['b3']);
  });
});

describe('triedOn', () => {
  const name = (s) => s.title || 'Untitled shoot';
  const shoots = [
    { id: 's1', title: 'Rooftop', triedIdeas: [{ id: 'i1', at: '2026-12-01', how: ' Worked, low angle ' }] },
    { id: 's2', title: 'Studio', triedIdeas: [{ id: 'i2', at: '2026-12-05' }, { id: 'i1', at: '2026-12-04' }] },
    { id: 's3', triedIdeas: [{ id: 'i1' }] },
    { id: 's4' },
    { title: 'no id', triedIdeas: [{ id: 'i1' }] },
    null,
    { id: 's5', triedIdeas: [null, { id: 'i9' }] },
  ];
  it('the shoots it was tried on, newest first', () => {
    expect(triedOn('i1', shoots, name)).toEqual([
      { shootId: 's2', name: 'Studio', at: '2026-12-04', how: '' },
      { shootId: 's1', name: 'Rooftop', at: '2026-12-01', how: 'Worked, low angle' },
      { shootId: 's3', name: 'Untitled shoot', at: '', how: '' },
    ]);
  });
  it('none for an idea never tried', () => {
    expect(triedOn('i7', shoots, name)).toEqual([]);
  });
  it('none for no shoots', () => {
    expect(triedOn('i1', undefined, name)).toEqual([]);
  });
});

describe('finalsKey', () => {
  it('is the shoot id and __final', () => {
    expect(finalsKey('s1')).toBe('s1__final');
    expect(finalsKey('')).toBe('__final');
    expect(finalsKey('a b')).toBe('a b__final');
  });
});

describe('examplesOf', () => {
  it('the finals marked with the idea, shoot by shoot', () => {
    const finals = {
      s1: [{ src: 'a', ideaIds: ['i1'] }, { src: 'b' }, { src: 'c', ideaIds: ['i2', 'i1'] }],
      s2: [{ src: 'd', ideaIds: ['i1'] }],
    };
    expect(examplesOf('i1', finals)).toEqual([{ shootId: 's1', src: 'a' }, { shootId: 's1', src: 'c' }, { shootId: 's2', src: 'd' }]);
  });
  it('leaves out finals with no picture', () => {
    expect(examplesOf('i1', { s: [null, { ideaIds: ['i1'] }, { src: '', ideaIds: ['i1'] }, { src: 3, ideaIds: ['i1'] }] })).toEqual([]);
  });
  it('none for nothing, or something odd', () => {
    expect(examplesOf('i1', undefined)).toEqual([]);
    expect(examplesOf('i1', 'x')).toEqual([]);
    expect(examplesOf('i1', { s: 'x' })).toEqual([]);
  });
});

describe('splitTried (Starky, 18 Dec)', () => {
  const ideas = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('splits the ideas into still to try and tried, keeping their order', () => {
    const shoots = [{ triedIdeas: [{ id: 'c' }, null, { id: ' ' }] }, null, { triedIdeas: [{ id: 'a' }] }, {}];
    expect(splitTried(ideas, shoots)).toEqual({ toTry: [{ id: 'b' }], tried: [{ id: 'a' }, { id: 'c' }] });
  });
  it('has everything still to try with no shoots', () => {
    expect(splitTried(ideas, undefined)).toEqual({ toTry: ideas, tried: [] });
  });
  it('is empty with no ideas', () => {
    expect(splitTried(null, [{ triedIdeas: [{ id: 'a' }] }])).toEqual({ toTry: [], tried: [] });
  });
});

describe("an idea's own shoot (Starky, 23 Dec)", () => {
  const own = { id: 'idea-a', refIdeaId: 'a', status: 'editing', capturedAt: '2026-12-30' };
  it('is the one made from it, or the one it was made from', () => {
    expect(ownShoot({ id: 'a' }, [null, { id: 's' }, own])).toBe(own);
    expect(ownShoot({ id: 'shoot-s', shootId: 's' }, [{ id: 's' }])).toEqual({ id: 's' });
  });
  it('is none when it has none', () => {
    expect(ownShoot({ id: 'b' }, [{ id: 's' }, {}, own])).toBeNull();
    expect(ownShoot({ id: 'b' }, undefined)).toBeNull();
  });
  it('counts as tried once it has been shot, and not before', () => {
    expect(triedOn('a', [own], () => 'Angel')).toEqual([{ shootId: 'idea-a', name: 'Angel', at: '2026-12-30', how: '' }]);
    expect(splitTried([{ id: 'a' }, { id: 'b' }], [own])).toEqual({ toTry: [{ id: 'b' }], tried: [{ id: 'a' }] });
    for (const status of ['prospect', 'planning', 'waiting_to_shoot', 'rescheduled', 'canceled', '', undefined]) {
      expect(triedOn('a', [{ ...own, status }], () => '')).toEqual([]);
      expect(splitTried([{ id: 'a' }], [{ ...own, status }]).tried).toEqual([]);
    }
  });
  it('is said once when it is also marked tried there, with how it went', () => {
    expect(triedOn('a', [{ ...own, triedIdeas: [{ id: 'a', at: '2026-12-29', how: 'Great' }] }], () => 'Angel')).toEqual([{ shootId: 'idea-a', name: 'Angel', at: '2026-12-29', how: 'Great' }]);
  });
});
