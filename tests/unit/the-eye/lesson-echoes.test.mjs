// the-eye/components/lesson-echoes.js: lessons that keep coming back
// (Starky, 18 Dec): the lessons to pick from, the repeats, Dig into it's
// lists and Pattern, and the try-next line at the next shoot.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/lesson-echoes.js');

const NAMES = ['recentLessons', 'lessonEchoOf', 'repeatedLessons', 'digsOpen', 'digsWaiting', 'sameKindShoots', 'patternEntry', 'tryNextFor', 'claimTryNext'];

function app(shoots = [], journalEntries = [], aside = []) {
  const ed = {
    state: { shoots, journalEntries },
    POST_CAPTURE_STATUSES: ['captured', 'editing', 'delivered'],
    shootDisplayName: s => s.title,
    promptAside: key => aside.includes(key),
    todayStr: () => '2026-12-07',
    uid: () => 'new-id',
  };
  window.EyeParts.addLessonEchoes(ed);
  return ed;
}
const shot = (id, date, more = {}) => ({ id, title: id, date, status: 'delivered', ...more });

describe('addLessonEchoes', () => {
  it('adds exactly its names, and keeps what is on window.EyeParts', async () => {
    const ed = {};
    window.EyeParts.addLessonEchoes(ed);
    expect(Object.keys(ed)).toEqual(NAMES);
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/lesson-echoes.js');
    expect(window.EyeParts.other).toBe(1);
  });
});

describe('recentLessons', () => {
  it('gives the last five lessons from other shot shoots, newest first', () => {
    const shoots = [
      shot('Me', '2026-12-01', { lessonsLearned: 'Mine' }),
      shot('A', '2026-01-01', { lessonsLearned: 'a' }),
      shot('B', '2026-02-01', { lessonsLearned: ' b ' }),
      shot('C', '2026-03-01', { lessonsLearned: 'c' }),
      shot('D', '2026-04-01', { lessonsLearned: 'd' }),
      shot('E', '2026-05-01', { lessonsLearned: 'e' }),
      shot('F', '2026-06-01', { lessonsLearned: 'f' }),
      shot('Blank', '2026-07-01', { lessonsLearned: ' ' }),
      shot('Planned', '2026-08-01', { lessonsLearned: 'p', status: 'planning' }),
      shot('Undated', undefined, { lessonsLearned: 'u' }),
    ];
    const ed = app(shoots);
    expect(ed.recentLessons(shoots[0])).toEqual([
      { id: 'F', name: 'F', date: '2026-06-01', text: 'f' },
      { id: 'E', name: 'E', date: '2026-05-01', text: 'e' },
      { id: 'D', name: 'D', date: '2026-04-01', text: 'd' },
      { id: 'C', name: 'C', date: '2026-03-01', text: 'c' },
      { id: 'B', name: 'B', date: '2026-02-01', text: 'b' },
    ]);
  });
  it('puts an undated lesson last', () => {
    const shoots = [shot('Me', '2026-12-01'), shot('Undated', undefined, { lessonsLearned: 'u' }), shot('A', '2026-01-01', { lessonsLearned: 'a' })];
    expect(app(shoots).recentLessons(shoots[0]).map(l => `${l.id} ${l.date}`)).toEqual(['A 2026-01-01', 'Undated ']);
  });
  it('is empty with no other lessons', () => {
    expect(app([shot('Me', '2026-12-01', { lessonsLearned: 'x' })]).recentLessons({ id: 'Me' })).toEqual([]);
  });
});

describe('lessonEchoOf', () => {
  const ed = app([shot('A', '2026-01-01')]);
  it('is the shoot it echoes', () => { expect(ed.lessonEchoOf({ lessonEcho: 'A' }).id).toBe('A'); });
  it('is null for none, a shoot since deleted, or no shoot', () => {
    expect(ed.lessonEchoOf({})).toBe(null);
    expect(ed.lessonEchoOf({ lessonEcho: 'Gone' })).toBe(null);
    expect(ed.lessonEchoOf(null)).toBe(null);
  });
});

describe('repeatedLessons', () => {
  it('lists the lessons that came back between two days, inclusive', () => {
    const ed = app([
      shot('First', '2026-01-01', { lessonsLearned: 'Tape' }),
      shot('Again', '2026-03-01', { lessonsLearned: ' Tape again ', lessonEcho: 'First' }),
      shot('Edge', '2026-12-31', { lessonsLearned: 'x', lessonEcho: 'First' }),
      shot('Outside', '2027-01-01', { lessonsLearned: 'x', lessonEcho: 'First' }),
      shot('Gone echo', '2026-04-01', { lessonsLearned: 'x', lessonEcho: 'Deleted' }),
      shot('No words', '2026-05-01', { lessonsLearned: '', lessonEcho: 'First' }),
      shot('Undated', undefined, { lessonsLearned: 'x', lessonEcho: 'First' }),
    ]);
    expect(ed.repeatedLessons('2026-03-01', '2026-12-31')).toEqual([
      { shootId: 'Again', name: 'Again', text: 'Tape again', echoName: 'First' },
      { shootId: 'Edge', name: 'Edge', text: 'x', echoName: 'First' },
    ]);
  });
});

describe('digsOpen and digsWaiting', () => {
  const shoots = [
    shot('First', '2026-01-01'),
    shot('Dug', '2026-02-01', { lessonEcho: 'First' }),
    shot('Open', '2026-03-01', { lessonEcho: 'First' }),
    shot('Aside', '2026-04-01', { lessonEcho: 'First' }),
    shot('Gone', '2026-05-01', { lessonEcho: 'Deleted' }),
  ];
  const ed = app(shoots, [{ kind: 'pattern', fromShootId: 'Dug' }, { kind: 'season', fromShootId: 'Open' }], ['dig:Aside']);
  it('lists the repeats with no Pattern yet, set aside or not', () => {
    expect(ed.digsOpen()).toEqual([{ id: 'Open', name: 'Open', echoName: 'First' }, { id: 'Aside', name: 'Aside', echoName: 'First' }]);
  });
  it('leaves the ones set aside off the Today card', () => {
    expect(ed.digsWaiting()).toEqual([{ id: 'Open', name: 'Open', echoName: 'First' }]);
  });
});

describe('sameKindShoots', () => {
  it('gives other shot shoots of the same kind, newest first, twelve at most', () => {
    const many = Array.from({ length: 14 }, (_, i) => shot(`H${i}`, `2026-01-${String(i + 1).padStart(2, '0')}`, { category: 'headshot' }));
    const me = shot('Me', '2026-12-01', { category: 'headshot' });
    const ed = app([me, ...many, shot('Fashion', '2026-06-01', { category: 'fashion' }), shot('Planned', '2026-06-01', { category: 'headshot', status: 'planning' })]);
    const got = ed.sameKindShoots(me).map(s => s.id);
    expect(got).toHaveLength(12);
    expect(got[0]).toBe('H13');
    expect(got[11]).toBe('H2');
  });
  it('is empty for a shoot with no kind', () => {
    expect(app([shot('A', '2026-01-01', { category: '' })]).sameKindShoots({ id: 'Me', category: '' })).toEqual([]);
  });
});

describe('patternEntry', () => {
  const shoots = [
    shot('First', '2026-01-01', { lessonsLearned: 'Tape' }),
    shot('Again', '2026-03-01', { lessonsLearned: ' Bring more  gaffer tape than you think you will ever need ', lessonEcho: 'First' }),
    shot('Third', '2026-02-01'),
  ];
  const ed = app(shoots);
  it('makes a Pattern linking the shoot, the one it echoes and the ones ticked', () => {
    expect(ed.patternEntry(shoots[1], { why: ' Rushing ', shootIds: ['Third', 'First', 'Deleted'], tryNext: ' Pack the night before ' })).toEqual({
      id: 'new-id',
      kind: 'pattern',
      title: 'Bring more gaffer tape than you think you',
      body: 'The lesson: Bring more  gaffer tape than you think you will ever need\n\nWhy it keeps happening: Rushing\n\nWhere it came up: Again, First, Third\n\nTo try next shoot: Pack the night before',
      tags: [],
      createdAt: '2026-12-07',
      fromShootId: 'Again',
      shootIds: ['Again', 'First', 'Third', 'Deleted'],
      why: 'Rushing',
      tryNext: 'Pack the night before',
      nextShootId: null,
    });
  });
  it('copes with no answers, no lesson and no echo', () => {
    const e = ed.patternEntry(shot('Lone', '2026-01-01'), undefined);
    expect(e.title).toBe('A lesson that came back');
    expect(e.shootIds).toEqual(['Lone']);
    expect(e.body).toBe('');
    expect([e.why, e.tryNext]).toEqual(['', '']);
  });
});

describe('tryNextFor and claimTryNext', () => {
  const pattern = (more) => ({ kind: 'pattern', tryNext: 'Pack early', createdAt: '2026-12-01', shootIds: ['Old'], nextShootId: null, ...more });
  it('shows a try-next at the next shoot after it was written', () => {
    const ed = app([], [pattern()]);
    expect(ed.tryNextFor({ id: 'Next', date: '2026-12-01' })).toHaveLength(1);
    expect(ed.tryNextFor({ id: 'Before', date: '2026-11-30' })).toEqual([]);
    expect(ed.tryNextFor({ id: 'Undated' })).toHaveLength(1); // today counts
  });
  it('leaves out a shoot it was about, one with no try-next, and other entries', () => {
    const ed = app([], [pattern(), pattern({ tryNext: ' ' }), { kind: 'season', tryNext: 'x', createdAt: '2026-01-01' }]);
    expect(ed.tryNextFor({ id: 'Old', date: '2026-12-05' })).toEqual([]);
    expect(ed.tryNextFor({ id: 'Next', date: '2026-12-05' })).toHaveLength(1);
  });
  it('once shown at a shoot, it stays with that shoot only', () => {
    const p = pattern();
    const ed = app([], [p]);
    expect(ed.claimTryNext({ id: 'Next', date: '2026-12-05' })).toBe(true);
    expect(p.nextShootId).toBe('Next');
    expect(ed.claimTryNext({ id: 'Next', date: '2026-12-05' })).toBe(false);
    expect(ed.tryNextFor({ id: 'Next', date: '2026-12-05' })).toEqual([p]);
    expect(ed.tryNextFor({ id: 'Later', date: '2026-12-20' })).toEqual([]);
  });
  it('claims nothing when there is nothing to show', () => {
    expect(app([], []).claimTryNext({ id: 'Next', date: '2026-12-05' })).toBe(false);
  });
});
