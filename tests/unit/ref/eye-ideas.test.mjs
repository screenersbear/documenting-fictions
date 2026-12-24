// ref/data/eye-ideas.js: The Eye's ideas brought into Ref once (Starky, 23 Dec).
import { describe, it, expect } from 'vitest';
import { DONE_KEY, UNTIL, ideaIdFor, madeAt, shootsToBring, peopleOnShoot, pictureKeys, picturesOf, ideaFromShoot, readDone, keepDone } from '../../../ref/data/eye-ideas.js';

const idAt = (ms) => `${ms.toString(36)}abc123`;
const OLD = idAt(Date.UTC(2026, 6, 22));
const shoot = { id: OLD, title: 'angel on the run', status: 'prospect' };

describe('ideaIdFor and pictureKeys', () => {
  it('come from the shoot alone', () => {
    expect(ideaIdFor('s1')).toBe('shoot-s1');
    expect(pictureKeys('s1')).toEqual(['s1', 's1__cover']);
    expect(ideaIdFor('s2')).not.toBe(ideaIdFor('s1'));
  });
});

describe('madeAt', () => {
  it('reads the time from an id The Eye made', () => { expect(madeAt(OLD)).toBe(Date.UTC(2026, 6, 22)); });
  it('is not a number for any other id', () => {
    for (const id of ['', undefined, 'p1', `idea-${OLD}`, `${OLD}-x`, 'abcdefghijkl']) expect(madeAt(id)).toBeNaN();
  });
  it('takes a short end', () => { expect(madeAt(OLD.slice(0, 13))).toBe(Date.UTC(2026, 6, 22)); });
});

describe('shootsToBring', () => {
  it('brings an Idea made before that day was out', () => {
    expect(shootsToBring([null, shoot], [], [])).toEqual([shoot]);
    expect(shootsToBring([shoot], undefined, undefined)).toEqual([shoot]);
  });
  it('leaves later ones: it is one time only', () => {
    expect(UNTIL).toBe(Date.UTC(2026, 11, 24, 12));
    expect(shootsToBring([{ ...shoot, id: idAt(UNTIL) }], [], [])).toEqual([]);
    expect(shootsToBring([{ ...shoot, id: idAt(UNTIL - 1) }], [], [])).toHaveLength(1);
  });
  it('leaves other statuses, archived ones, and ones joined to an idea', () => {
    expect(shootsToBring([{ ...shoot, status: 'planning' }, { ...shoot, archived: true }, { ...shoot, refIdeaId: 'a' }], [], [])).toEqual([]);
  });
  it('brings none twice: the idea is here, or was and is deleted', () => {
    expect(shootsToBring([shoot], [null, { id: `shoot-${OLD}` }], [])).toEqual([]);
    expect(shootsToBring([shoot], [], [OLD])).toEqual([]);
  });
  it('is empty with no shoots', () => { expect(shootsToBring(undefined, [], [])).toEqual([]); });
});

describe('peopleOnShoot', () => {
  it('names each talent with their handles', () => {
    expect(peopleOnShoot({ talents: [{ name: ' Serenity ', socialHandles: [null, { platform: 'instagram', handle: ' ser ' }, { platform: 'tiktok', handle: 'st' }] }, { name: '' }, null] }))
      .toEqual([{ name: 'Serenity', instagram: 'ser', tiktok: 'st' }]);
  });
  it('makes do without handles', () => { expect(peopleOnShoot({ talents: [{ name: 'Jo' }] })).toEqual([{ name: 'Jo', instagram: '', tiktok: '' }]); });
  it('is empty with no talent', () => { expect(peopleOnShoot({})).toEqual([]); });
});

describe('picturesOf', () => {
  it('is the mood board, in either shape The Eye kept', () => {
    expect(picturesOf('s', new Map([['s', ['data:a', { src: 'data:b' }, null, { src: '' }]], ['s__cover', [{ src: 'data:c' }]]]))).toEqual(['data:a', 'data:b']);
  });
  it('is the cover when there is no mood board', () => { expect(picturesOf('s', new Map([['s__cover', [{ src: 'data:c' }]]]))).toEqual(['data:c']); });
  it('is empty with neither', () => { expect(picturesOf('s', new Map())).toEqual([]); });
});

describe('ideaFromShoot', () => {
  it('keeps the name, the words, the photos and the people, joined to the shoot', () => {
    expect(ideaFromShoot({ ...shoot, premise: ' Wings ', story: 'On the run', elevatorPitch: ' ', generalNotes: 'Night' }, ['p'], [{ id: 'n', name: 'Nina' }])).toEqual({
      id: `shoot-${OLD}`, name: 'angel on the run', kind: '', note: 'Wings\n\nOn the run\n\nNight', photoIds: ['p'], boardIds: [], putAway: false,
      people: [{ id: 'n', name: 'Nina' }], shootId: OLD, createdAt: '2026-07-22T00:00:00.000Z',
    });
  });
  it('is named for its talent when it has no title', () => { expect(ideaFromShoot({ ...shoot, title: '' }, [], [{ id: 'n', name: 'Nina' }]).name).toBe('Nina'); });
  it('is a New idea with neither', () => { expect(ideaFromShoot({ ...shoot, title: undefined }, [], [])).toMatchObject({ name: 'New idea', note: '' }); });
});

describe('readDone and keepDone', () => {
  const store = (v) => { const m = { [DONE_KEY]: v }; return { getItem: (k) => m[k] ?? null, setItem: (k, x) => { m[k] = x; } }; };
  it('remembers each shoot once', () => {
    const s = store();
    keepDone(s, 'a'); keepDone(s, 'b'); keepDone(s, 'a');
    expect(readDone(s)).toEqual(['a', 'b']);
  });
  it('is empty for nothing, or something else', () => {
    expect(readDone(store())).toEqual([]);
    expect(readDone(store('{"a":1}'))).toEqual([]);
    expect(readDone(store('nope'))).toEqual([]);
  });
  it('carries on when storage is refused', () => {
    expect(() => keepDone({ getItem: () => null, setItem: () => { throw new Error('full'); } }, 'a')).not.toThrow();
  });
});
