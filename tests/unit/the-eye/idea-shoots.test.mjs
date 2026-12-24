// the-eye/components/idea-shoots.js: Ref's ideas as Idea shoots (Starky, 23
// Dec): which get one, which are joined to the shoot they came from, and the shoot.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/idea-shoots.js');

function app() {
  let n = 0;
  const ed = { blankShootRecord: id => ({ id, title: '', premise: '', talents: [], status: 'prospect' }), uid: () => `t${++n}` };
  window.EyeParts.addIdeaShoots(ed);
  return ed;
}
const NONE = { make: [], join: [] };

describe('addIdeaShoots', () => {
  it('adds exactly its names, and keeps what is on window.EyeParts', async () => {
    const ed = {};
    window.EyeParts.addIdeaShoots(ed);
    expect(Object.keys(ed)).toEqual(['ideaShootId', 'ideaShootPlan', 'shootFromIdea', 'withIdeaShoots']);
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/idea-shoots.js');
    expect(window.EyeParts.other).toBe(1);
  });
});

describe('ideaShootId', () => {
  const ed = app();
  it('comes from the idea alone, so two devices make the same shoot', () => {
    expect(ed.ideaShootId('a')).toBe('idea-a');
    expect(ed.ideaShootId('a')).toBe(app().ideaShootId('a'));
    expect(ed.ideaShootId('b')).not.toBe(ed.ideaShootId('a'));
  });
});

describe('ideaShootPlan', () => {
  const ed = app();
  const idea = { id: 'a', name: 'Street angel' };
  it('makes one for an idea with none', () => {
    expect(ed.ideaShootPlan([idea], { shoots: [null, { id: 's1' }], ideaShoots: ['z'] })).toEqual({ make: [idea], join: [] });
    expect(ed.ideaShootPlan([idea], undefined)).toEqual({ make: [idea], join: [] });
  });
  it('makes none twice: by the shoot, its id, or the ideas remembered (its shoot deleted)', () => {
    expect(ed.ideaShootPlan([idea], { shoots: [{ id: 's1', refIdeaId: 'a' }] })).toEqual(NONE);
    expect(ed.ideaShootPlan([idea], { shoots: [{ id: 'idea-a' }] })).toEqual(NONE);
    expect(ed.ideaShootPlan([idea], { shoots: [], ideaShoots: ['a'] })).toEqual(NONE);
  });
  it('makes none for one put away, or tried on a shoot already', () => {
    expect(ed.ideaShootPlan([{ ...idea, putAway: true }], {})).toEqual(NONE);
    expect(ed.ideaShootPlan([idea], { shoots: [{ id: 's1', triedIdeas: [null, { id: 'a' }] }] })).toEqual(NONE);
  });
  it('joins an idea made from a shoot here, once, and never makes it another', () => {
    const from = { id: 'shoot-s1', shootId: 's1' };
    expect(ed.ideaShootPlan([from], { shoots: [{ id: 's1' }] })).toEqual({ make: [], join: [{ shootId: 's1', ideaId: 'shoot-s1' }] });
    expect(ed.ideaShootPlan([from], { shoots: [{ id: 's1', refIdeaId: 'shoot-s1' }] })).toEqual(NONE);
    expect(ed.ideaShootPlan([from], { shoots: [] })).toEqual(NONE);
  });
  it('passes over what is not an idea', () => {
    expect(ed.ideaShootPlan([null, {}, { id: ' ' }], {})).toEqual(NONE);
    expect(ed.ideaShootPlan(undefined, {})).toEqual(NONE);
  });
});

describe('shootFromIdea', () => {
  it('is an Idea with its name, note and people, joined to the idea', () => {
    expect(app().shootFromIdea({ id: 'a', name: ' Street angel ', note: ' Wings ' }, [{ name: ' Nina ', instagram: ' nina ' }, { name: 'Jo', instagram: '' }, { name: ' ' }, null])).toEqual({
      id: 'idea-a', title: 'Street angel', premise: 'Wings', status: 'prospect', refIdeaId: 'a',
      talents: [{ id: 't1', name: 'Nina', socialHandles: [{ platform: 'instagram', handle: 'nina' }], photo: '' }, { id: 't2', name: 'Jo', socialHandles: [], photo: '' }],
    });
  });
  it('makes do with an idea that has only an id', () => {
    expect(app().shootFromIdea({ id: 'a' })).toEqual({ id: 'idea-a', title: 'New idea', premise: '', talents: [], status: 'prospect', refIdeaId: 'a' });
  });
  it('reads words only', () => {
    expect(app().shootFromIdea({ id: 'a', name: 5, note: {} }, 'x')).toMatchObject({ title: 'New idea', premise: '', talents: [] });
  });
});

describe('withIdeaShoots', () => {
  const ed = app();
  it('adds, each once', () => { expect(ed.withIdeaShoots(['a'], ['b', 'a'])).toEqual(['a', 'b']); });
  it('starts from nothing', () => { expect(ed.withIdeaShoots(undefined, ['a'])).toEqual(['a']); });
  it('keeps what was there with nothing new', () => { expect(ed.withIdeaShoots(['a'], [])).toEqual(['a']); });
});
