import { describe, it, expect } from 'vitest';
import { DREAM_KEY, IDEAS_KEY, NAME_MOST, readDream, ideaFromWords, dreamIds, withDream, withoutDream, dreamOf, forLine, dreamIdeas, keepDreamIdeas, dreamToAdd, ideaPeople, withPerson, withoutPerson, whoFor, dreamNamed, newPersonAsk, addToDreamCopy } from '../../../ref/data/dream-ideas.js';

const store = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};
const noor = { id: 'd1', name: 'Noor Ali', kind: 'person', why: 'her light', idea: '' };
const acme = { id: 'd2', name: 'Acme', kind: 'brand', why: '', idea: '' };

describe('readDream', () => {
  it('reads the list Rounds left', () => {
    expect(readDream(store({ [DREAM_KEY]: JSON.stringify([noor, acme]) }))).toEqual([noor, acme]);
  });
  it('is empty with none, bad words or not a list', () => {
    expect(readDream(store())).toEqual([]);
    expect(readDream(store({ [DREAM_KEY]: '{oops' }))).toEqual([]);
    expect(readDream(store({ [DREAM_KEY]: '{"a":1}' }))).toEqual([]);
  });
  it('leaves out entries without an id or name and tidies the rest', () => {
    const raw = [null, { id: '', name: 'X' }, { id: 'x', name: ' ' }, { id: ' d3 ', name: ' Sam  Lee ', kind: 'odd', why: 3 }];
    expect(readDream(store({ [DREAM_KEY]: JSON.stringify(raw) }))).toEqual([{ id: 'd3', name: 'Sam Lee', kind: 'person', why: '', idea: '' }]);
  });
});

describe('ideaFromWords', () => {
  it('keeps short words as the name', () => {
    expect(ideaFromWords('  Window light  portraits ')).toEqual({ name: 'Window light portraits', note: '' });
  });
  it('is empty for nothing', () => {
    expect(ideaFromWords('')).toEqual({ name: '', note: '' });
    expect(ideaFromWords(null)).toEqual({ name: '', note: '' });
    expect(ideaFromWords('   ')).toEqual({ name: '', note: '' });
  });
  it('names a long one from its first sentence and keeps it all as the note', () => {
    const w = 'Shoot in the laundromat at night. Fluorescent light, a red coat, long exposure for the machines.';
    expect(ideaFromWords(w)).toEqual({ name: 'Shoot in the laundromat at night', note: w });
  });
  it('names one that starts with a full stop from all its words', () => {
    const w = '... then a long thought about mirrors, smoke and a dancer in a hallway at dawn with no sentence end';
    const r = ideaFromWords(w);
    expect(r.note).toBe(w);
    expect(r.name.startsWith('... then a long thought')).toBe(true);
    expect(r.name.length).toBeLessThanOrEqual(NAME_MOST + 1);
  });
  it('cuts a long first sentence at a word', () => {
    const w = 'A very long first thought that keeps on going and going past where a name should stop';
    const { name, note } = ideaFromWords(w);
    expect(name.length).toBeLessThanOrEqual(NAME_MOST);
    expect(w.startsWith(name)).toBe(true);
    expect(name.endsWith(' ')).toBe(false);
    expect(note).toBe(w);
  });
  it('cuts a long word with no spaces at the most', () => {
    const w = 'x'.repeat(80);
    expect(ideaFromWords(w).name).toBe('x'.repeat(NAME_MOST));
  });
  it('takes the first line of words on more than one', () => {
    expect(ideaFromWords('Red coat\nin the rain')).toEqual({ name: 'Red coat', note: 'Red coat\nin the rain' });
  });
  it('keeps exactly the most as a name', () => {
    const w = 'y'.repeat(NAME_MOST);
    expect(ideaFromWords(w)).toEqual({ name: w, note: '' });
  });
});

describe('tags', () => {
  it('adds an id once and takes one off', () => {
    const i = withDream(withDream({ name: 'A' }, 'd1'), 'd1');
    expect(dreamIds(i)).toEqual(['d1']);
    expect(dreamIds(withDream(i, 'd2'))).toEqual(['d1', 'd2']);
    expect(dreamIds(withoutDream(withDream(i, 'd2'), 'd1'))).toEqual(['d2']);
  });
  it('reads none from an idea without, or with odd ones', () => {
    expect(dreamIds({})).toEqual([]);
    expect(dreamIds(null)).toEqual([]);
    expect(dreamIds({ dream: ['', 3, ' d1 ', 'd1'] })).toEqual(['d1']);
  });
  it('finds who an idea is for, in order, leaving out ones gone', () => {
    expect(dreamOf({ dream: ['d2', 'gone', 'd1'] }, [noor, acme])).toEqual([acme, noor]);
    expect(dreamOf({}, [noor])).toEqual([]);
    expect(dreamOf({ dream: ['d1'] }, null)).toEqual([]);
  });
  it('says who it is for', () => {
    expect(forLine([])).toBe('');
    expect(forLine(null)).toBe('');
    expect(forLine([noor])).toBe('For Noor Ali');
    expect(forLine([noor, acme])).toBe('For Noor Ali and Acme');
    expect(forLine([noor, acme, { name: 'Sam' }])).toBe('For Noor Ali, Acme and Sam');
  });
});

describe('dreamIdeas', () => {
  it('maps each dream id to the newest idea still to try', () => {
    const ideas = [
      { name: 'Old', dream: ['d1'], updatedAt: '2026-01-01' },
      { name: 'New', dream: ['d1', 'd2'], updatedAt: '2026-02-01' },
      { name: 'Away', dream: ['d3'], putAway: true, updatedAt: '2026-03-01' },
    ];
    expect(dreamIdeas(ideas)).toEqual({ d1: 'New', d2: 'New' });
  });
  it('is empty for none', () => {
    expect(dreamIdeas([])).toEqual({});
    expect(dreamIdeas(null)).toEqual({});
    expect(dreamIdeas([null, { name: '', dream: ['d1'] }])).toEqual({});
  });
  it('is kept for the shelf', () => {
    const s = store();
    keepDreamIdeas(s, [{ name: 'A', dream: ['d1'] }]);
    expect(JSON.parse(s.getItem(IDEAS_KEY))).toEqual({ d1: 'A' });
  });
  it('says nothing when storage refuses', () => {
    expect(() => keepDreamIdeas({ setItem: () => { throw new Error('full'); } }, [])).not.toThrow();
  });
});

describe('dreamToAdd', () => {
  it('lists people not yet in the one list', () => {
    expect(dreamToAdd([noor, acme, { id: 'd3', name: 'Sam', kind: 'person' }], [{ name: 'sam' }])).toEqual([noor]);
  });
  it('is empty for none', () => {
    expect(dreamToAdd([], [])).toEqual([]);
    expect(dreamToAdd(null, null)).toEqual([]);
    expect(dreamToAdd([null, { name: '' }], [])).toEqual([]);
  });
});

describe('the other people an idea is for', () => {
  const june = { id: 'p1', name: 'June Park' };
  it('adds someone once and takes them off', () => {
    const i = withPerson(withPerson({ name: 'A' }, june), { ...june, name: 'Again' });
    expect(i).toEqual({ name: 'A', people: [june] });
    expect(withPerson(i, { id: ' p2 ', name: ' Leo  Diaz ', photo: 'x' }).people).toEqual([june, { id: 'p2', name: 'Leo Diaz' }]);
    expect(withoutPerson(withPerson(i, { id: 'p2', name: 'Leo' }), ' p1 ').people).toEqual([{ id: 'p2', name: 'Leo' }]);
    expect(withoutPerson({}, 'p1').people).toEqual([]);
  });
  it('leaves out ones with no id or name, and reads none from odd ones', () => {
    expect(ideaPeople({ people: [null, { id: '', name: 'X' }, { id: 'x', name: ' ' }, june] })).toEqual([june]);
    for (const odd of [null, {}, { people: 'June' }]) expect(ideaPeople(odd)).toEqual([]);
  });
  it('lists dream people first, then the others', () => {
    expect(whoFor({ dream: ['d1'], people: [june] }, [noor, acme])).toEqual([noor, june]);
    expect(whoFor({}, [noor])).toEqual([]);
    expect(forLine(whoFor({ people: [june] }, []))).toBe('For June Park');
  });
});

describe('dreamNamed', () => {
  it('finds a person by name, whatever the capitals', () => {
    expect(dreamNamed([acme, noor], ' noor ali ')).toEqual(noor);
  });
  it('is null for a brand, no such name, no name or no list', () => {
    expect(dreamNamed([acme, noor], 'Acme')).toBeNull();
    expect(dreamNamed([noor], 'Noor')).toBeNull();
    expect(dreamNamed([null, { name: '' }], '')).toBeNull();
    expect(dreamNamed(null, 'Noor Ali')).toBeNull();
  });
});

describe('newPersonAsk', () => {
  const ids = () => { let n = 0; return () => `n${++n}`; };
  it('asks Rounds for a page, and the Dream list when they are a dream person', () => {
    expect(newPersonAsk({ name: ' Mia  Wong ', handle: ' mia ', dream: true }, ids())).toEqual({ do: 'add', from: 'ref', personId: 'n1', name: 'Mia Wong', handle: 'mia', dreamId: 'dr-n2' });
  });
  it('leaves the Dream list out otherwise', () => {
    expect(newPersonAsk({ name: 'Mia' }, ids())).toEqual({ do: 'add', from: 'ref', personId: 'n1', name: 'Mia', handle: '' });
  });
  it('is null with no name', () => {
    expect(newPersonAsk({ name: ' ', dream: true }, ids())).toBeNull();
    expect(newPersonAsk(undefined, ids())).toBeNull();
  });
});

describe('addToDreamCopy', () => {
  it('puts them on top, once', () => {
    const s = store({ [DREAM_KEY]: JSON.stringify([noor]) });
    expect(addToDreamCopy(s, { dreamId: 'd9', name: 'Mia' })).toBe(true);
    addToDreamCopy(s, { dreamId: 'd9', name: 'Mia Wong' });
    expect(readDream(s)).toEqual([{ id: 'd9', name: 'Mia Wong', kind: 'person', why: '', idea: '' }, noor]);
  });
  it('starts a list when there is none', () => {
    const s = store();
    addToDreamCopy(s, { dreamId: 'd9', name: 'Mia' });
    expect(JSON.parse(s.getItem(DREAM_KEY))).toEqual([{ id: 'd9', name: 'Mia', kind: 'person', why: '', idea: '' }]);
  });
  it('is false when storage refuses', () => {
    expect(addToDreamCopy({ getItem: () => null, setItem: () => { throw new Error('full'); } }, { dreamId: 'd', name: 'M' })).toBe(false);
  });
});
