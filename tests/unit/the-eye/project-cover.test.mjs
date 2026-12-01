// the-eye/components/project-cover.js: a project's cover on every day in it.
import { describe, it, expect } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/project-cover.js');

const ed = {};
window.EyeParts.addProjectCover(ed);
const { withProjectCover } = ed;

const day1 = { id: 'a', projectId: 'p1', projectPhoto: 'old' };
const day2 = { id: 'b', projectId: 'p1', projectPhoto: null };
const other = { id: 'c', projectId: 'p2', projectPhoto: 'theirs' };
const alone = { id: 'd', projectId: '' };

describe('withProjectCover', () => {
  it('puts the photo on every day in the project, and says which', () => {
    const { shoots, ids } = withProjectCover([day1, other, day2, alone], 'p1', 'new');
    expect(ids).toEqual(['a', 'b']);
    expect(shoots.map((s) => s.projectPhoto)).toEqual(['new', 'theirs', 'new', undefined]);
  });
  it('leaves other shoots as the same objects, and the old ones unchanged', () => {
    const list = [day1, other, alone];
    const { shoots } = withProjectCover(list, 'p1', 'new');
    expect(shoots[1]).toBe(other);
    expect(shoots[2]).toBe(alone);
    expect(day1.projectPhoto).toBe('old');
  });
  it('a project of one day', () => {
    expect(withProjectCover([day1], 'p1', 'x')).toEqual({ shoots: [{ ...day1, projectPhoto: 'x' }], ids: ['a'] });
  });
  it('changes nothing for a project with no shoots', () => {
    const list = [other, alone];
    const out = withProjectCover(list, 'p9', 'new');
    expect(out.ids).toEqual([]);
    expect(out.shoots).toBe(list);
  });
  it('changes nothing without a project or a photo', () => {
    const list = [day1, day2];
    for (const [id, photo] of [['', 'x'], [null, 'x'], ['p1', ''], ['p1', null], ['p1', 42]]) {
      const out = withProjectCover(list, id, photo);
      expect(out.ids).toEqual([]);
      expect(out.shoots).toBe(list);
    }
  });
  it('an empty list, or none at all', () => {
    expect(withProjectCover([], 'p1', 'x')).toEqual({ shoots: [], ids: [] });
    expect(withProjectCover(undefined, 'p1', 'x')).toEqual({ shoots: [], ids: [] });
    expect(withProjectCover('nope', 'p1', 'x')).toEqual({ shoots: [], ids: [] });
  });
  it('skips holes in the list', () => {
    const { shoots, ids } = withProjectCover([null, day2], 'p1', 'x');
    expect(ids).toEqual(['b']);
    expect(shoots[0]).toBeNull();
  });
});
