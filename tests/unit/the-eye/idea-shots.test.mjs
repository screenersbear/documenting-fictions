// the-eye/components/idea-shots.js: Ref's ideas in The Eye (Starky, 10 Dec):
// which show, a shot made from one, tried on a shoot, a final that shows one.
import { describe, it, expect, beforeAll, beforeEach } from 'vitest';

let ed;
let addIdeaShots;
beforeAll(async () => {
  delete window.EyeParts;
  await import('../../../the-eye/components/idea-shots.js');
  ({ addIdeaShots } = window.EyeParts);
});
beforeEach(() => {
  ed = {};
  addIdeaShots(ed);
});

describe('ideaKindName', () => {
  it('names each kind', () => {
    expect([ed.ideaKindName('technique'), ed.ideaKindName('prop'), ed.ideaKindName('concept')]).toEqual(['Technique', 'Prop', 'Concept']);
  });
  it('is empty for none', () => { expect(ed.ideaKindName('')).toBe(''); expect(ed.ideaKindName(undefined)).toBe(''); });
  it('is empty for a kind it does not know, even an object\'s own', () => {
    expect(ed.ideaKindName('lens')).toBe('');
    expect(ed.ideaKindName('toString')).toBe('');
  });
});

describe('ideasToShow', () => {
  it('the ones not put away, newest change first, cleaned', () => {
    const got = ed.ideasToShow([
      { id: 'a', name: ' A ', kind: 'prop', note: ' n ', photoIds: ['p', '', null], updatedAt: '2026-12-01', createdAt: ' 2026-11-01T10:00:00Z ' },
      { id: 'b', name: 'B', putAway: true, updatedAt: '2026-12-09' },
      { id: 'c', name: '', kind: 'nope', updatedAt: '2026-12-05' },
    ]);
    expect(got).toEqual([
      { id: 'c', name: 'New idea', kind: '', note: '', photoIds: [], tags: [], createdAt: '' },
      { id: 'a', name: 'A', kind: 'prop', note: 'n', photoIds: ['p'], tags: [], createdAt: '2026-11-01T10:00:00Z' },
    ]);
  });
  it('leaves out records with no id', () => {
    expect(ed.ideasToShow([null, { name: 'x' }, { id: ' ' }, { id: 'k' }]).map(i => i.id)).toEqual(['k']);
  });
  it('none for nothing', () => {
    expect(ed.ideasToShow(undefined)).toEqual([]);
    expect(ed.ideasToShow([])).toEqual([]);
  });
  it('keeps the Ref tags it was given, without blanks', () => {
    expect(ed.ideasToShow([{ id: 'x', tags: ['Fashion', '', null, 'Rooftop'] }])[0].tags).toEqual(['Fashion', 'Rooftop']);
  });
  it('one with no change date goes last', () => {
    expect(ed.ideasToShow([{ id: 'x' }, { id: 'y', updatedAt: '2026-01-01' }]).map(i => i.id)).toEqual(['y', 'x']);
  });
});

describe('withIdeaShot', () => {
  const idea = { id: 'i1', name: 'Mirror' };
  it('adds the idea as a shot at the end, marked with it', () => {
    const r = ed.withIdeaShot([{ text: 'Wide', checked: false }], idea);
    expect(r).toEqual({ added: true, list: [{ text: 'Wide', checked: false }, { text: 'Mirror', checked: false, ideaId: 'i1', ideaName: 'Mirror' }] });
  });
  it('does not add it twice', () => {
    const shots = [{ text: 'Mirror, low', ideaId: 'i1' }];
    const r = ed.withIdeaShot(shots, idea);
    expect(r.added).toBe(false);
    expect(r.list).toBe(shots);
  });
  it('starts a list from nothing', () => {
    expect(ed.withIdeaShot(undefined, idea).list).toHaveLength(1);
    expect(ed.withIdeaShot([null], idea).list).toHaveLength(2);
  });
});

describe('withTried and triedHere', () => {
  const idea = { id: 'i1', name: ' Mirror ' };
  it('adds the idea once, with when', () => {
    const t = ed.withTried([], idea, 'T');
    expect(t).toEqual([{ id: 'i1', name: 'Mirror', at: 'T' }]);
    expect(ed.withTried(t, idea, 'T2')).toEqual(t);
  });
  it('keeps the others, dropping broken ones', () => {
    expect(ed.withTried([{ id: 'x', name: 'X', at: 'a' }, null, { id: '' }], { id: 'i2', name: '' }, 'b'))
      .toEqual([{ id: 'x', name: 'X', at: 'a' }, { id: 'i2', name: 'New idea', at: 'b' }]);
    expect(ed.withTried(undefined, idea, 'c')).toHaveLength(1);
  });
  it('triedHere says whether the shoot tried it', () => {
    expect(ed.triedHere({ triedIdeas: [null, { id: 'i1' }] }, 'i1')).toBe(true);
    expect(ed.triedHere({ triedIdeas: [{ id: 'i2' }] }, 'i1')).toBe(false);
    expect(ed.triedHere({}, 'i1')).toBe(false);
    expect(ed.triedHere(null, 'i1')).toBe(false);
  });
});

describe('ideasTried', () => {
  it('the tried ones, then checked shots from an idea, each once', () => {
    const shoot = {
      triedIdeas: [{ id: 'a', name: 'A' }, null],
      shotList: [{ ideaId: 'a', checked: true }, { ideaId: 'b', ideaName: 'B', checked: true }, { ideaId: 'c', text: 'C shot', checked: true },
        { ideaId: 'd', checked: false }, { text: 'plain', checked: true }, null],
    };
    expect(ed.ideasTried(shoot)).toEqual([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C shot' }]);
  });
  it('a nameless one is New idea', () => {
    expect(ed.ideasTried({ triedIdeas: [{ id: 'z' }] })).toEqual([{ id: 'z', name: 'New idea' }]);
  });
  it('none for a shoot with nothing, or none', () => {
    expect(ed.ideasTried({})).toEqual([]);
    expect(ed.ideasTried(null)).toEqual([]);
  });
});

describe('withIdeaOn and showsIdea', () => {
  it('marks a final with an idea, once', () => {
    const f = ed.withIdeaOn({ src: 's' }, 'i1', true);
    expect(f).toEqual({ src: 's', ideaIds: ['i1'] });
    expect(ed.withIdeaOn(f, 'i1', true)).toEqual({ src: 's', ideaIds: ['i1'] });
    expect(ed.showsIdea(f, 'i1')).toBe(true);
  });
  it('takes the mark off, and the list when it is empty', () => {
    expect(ed.withIdeaOn({ src: 's', ideaIds: ['i1', 'i2'] }, 'i1', false)).toEqual({ src: 's', ideaIds: ['i2'] });
    expect(ed.withIdeaOn({ src: 's', ideaIds: ['i1'] }, 'i1', false)).toEqual({ src: 's' });
  });
  it('does not change the final given', () => {
    const f = { src: 's', ideaIds: ['i1'] };
    ed.withIdeaOn(f, 'i2', true);
    expect(f.ideaIds).toEqual(['i1']);
    expect(ed.showsIdea({ src: 's' }, 'i1')).toBe(false);
    expect(ed.showsIdea(null, 'i1')).toBe(false);
  });
});

describe('nextIdea', () => {
  const ideas = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('the one after the last shown', () => {
    expect(ed.nextIdea(ideas, 'a').id).toBe('b');
    expect(ed.nextIdea(ideas, 'c').id).toBe('a');
  });
  it('the first when none was shown', () => {
    expect(ed.nextIdea(ideas, null).id).toBe('a');
    expect(ed.nextIdea(ideas, 'gone').id).toBe('a');
  });
  it('null with no ideas', () => {
    expect(ed.nextIdea([], 'a')).toBeNull();
    expect(ed.nextIdea(undefined)).toBeNull();
  });
});

describe('exampleQuestion', () => {
  it('asks about one final', () => { expect(ed.exampleQuestion('Mirror', 1)).toBe('Is this an example of Mirror?'); });
  it('asks about several', () => { expect(ed.exampleQuestion(' Mirror ', 3)).toBe('Were any of these an example of Mirror?'); });
  it('says this idea with no name', () => { expect(ed.exampleQuestion('', 2)).toBe('Were any of these an example of this idea?'); });
});

describe('withTriedHow', () => {
  const idea = { id: 'i1', name: 'Mirror' };
  it('writes how it went on the tried idea', () => {
    expect(ed.withTriedHow([{ id: 'i1', name: 'Mirror', at: 'a' }], idea, ' Worked low ', 'b'))
      .toEqual([{ id: 'i1', name: 'Mirror', at: 'a', how: 'Worked low' }]);
  });
  it('adds the idea as tried when it was only a ticked shot', () => {
    expect(ed.withTriedHow([], idea, 'Fine', 'T')).toEqual([{ id: 'i1', name: 'Mirror', at: 'T', how: 'Fine' }]);
  });
  it('leaves the other tried ideas as they are', () => {
    const other = { id: 'i2', name: 'Smoke', at: 'x', how: 'Too much' };
    expect(ed.withTriedHow([other], idea, 'Fine', 'T')).toEqual([other, { id: 'i1', name: 'Mirror', at: 'T', how: 'Fine' }]);
  });
  it('blank words take it off', () => {
    expect(ed.withTriedHow([{ id: 'i1', name: 'Mirror', at: 'a', how: 'Old' }], idea, '  ', 'b')).toEqual([{ id: 'i1', name: 'Mirror', at: 'a' }]);
    expect(ed.withTriedHow([{ id: 'i1', name: 'Mirror', at: 'a' }], idea, undefined, 'b')).toEqual([{ id: 'i1', name: 'Mirror', at: 'a' }]);
  });
  it('keeps 1000 characters at most', () => {
    expect(ed.withTriedHow([], idea, 'x'.repeat(1200), 'T')[0].how).toHaveLength(1000);
  });
  it('does not change the list it was given', () => {
    const tried = [{ id: 'i1', name: 'Mirror', at: 'a' }];
    ed.withTriedHow(tried, idea, 'Fine', 'b');
    expect(tried).toEqual([{ id: 'i1', name: 'Mirror', at: 'a' }]);
  });
});

describe('ideasToAskHow', () => {
  it('the tried ideas not answered yet', () => {
    const shoot = { triedIdeas: [{ id: 'a', name: 'A', how: 'Done' }, { id: 'b', name: 'B' }], shotList: [{ checked: true, ideaId: 'c', ideaName: 'C' }] };
    expect(ed.ideasToAskHow(shoot)).toEqual([{ id: 'b', name: 'B' }, { id: 'c', name: 'C' }]);
  });
  it('three at most, the latest', () => {
    const shoot = { triedIdeas: ['a', 'b', 'c', 'd'].map(id => ({ id, name: id })) };
    expect(ed.ideasToAskHow(shoot).map(i => i.id)).toEqual(['b', 'c', 'd']);
  });
  it('an answer of only spaces is no answer', () => {
    expect(ed.ideasToAskHow({ triedIdeas: [{ id: 'a', name: 'A', how: '  ' }] })).toEqual([{ id: 'a', name: 'A' }]);
  });
  it('none for a shoot that tried nothing, or no shoot', () => {
    expect(ed.ideasToAskHow({})).toEqual([]);
    expect(ed.ideasToAskHow(null)).toEqual([]);
    expect(ed.ideasToAskHow({ triedIdeas: [null] })).toEqual([]);
  });
});

describe('ideaNamesOn', () => {
  const shoot = { triedIdeas: [{ id: 'a', name: 'Mirror' }, { id: 'b', name: 'Smoke' }] };
  it('names the ideas a final shows, in the order it was marked', () => {
    expect(ed.ideaNamesOn({ ideaIds: ['b', 'a'] }, shoot)).toEqual(['Smoke', 'Mirror']);
  });
  it('leaves out one the shoot does not know', () => {
    expect(ed.ideaNamesOn({ ideaIds: ['z', 'a'] }, shoot)).toEqual(['Mirror']);
  });
  it('none for a final that shows none, or no final or shoot', () => {
    expect(ed.ideaNamesOn({}, shoot)).toEqual([]);
    expect(ed.ideaNamesOn(null, shoot)).toEqual([]);
    expect(ed.ideaNamesOn({ ideaIds: ['a'] }, null)).toEqual([]);
  });
});
