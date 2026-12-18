// the-eye/components/season-check.js: the season check-in (Starky, 18 Dec):
// the seasons, which check-in waits on the Today card, setting one aside,
// what it shows beside its questions, and the Reflections entry it makes.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/season-check.js');

const NAMES = ['seasonOf', 'seasonBefore', 'firstMondayOf', 'seasonCheckDue', 'seasonTakesMonday', 'seasonsOpen', 'seasonFacts', 'seasonEntry', 'promptAside', 'setPromptAside', 'bringPromptBack'];

// A pretend app: today is the day given (Mon 7 Dec 2026 unless said).
function app(state = {}, today = '2026-12-07') {
  const ed = {
    state: { shoots: [], journalEntries: [], promptsSetAside: [], ...state },
    effectiveReportDateStr: () => today,
    todayStr: () => today,
    POST_CAPTURE_STATUSES: ['captured', 'editing', 'delivered'],
    shootDisplayName: s => s.title,
    saveState: vi.fn(),
    uid: () => 'new-id',
  };
  window.EyeParts.addSeasonCheck(ed);
  return ed;
}
const shot = (id, date, more = {}) => ({ id, title: id, date, status: 'delivered', ...more });

describe('addSeasonCheck', () => {
  it('adds exactly its names, and keeps what is on window.EyeParts', async () => {
    const ed = {};
    window.EyeParts.addSeasonCheck(ed);
    expect(Object.keys(ed)).toEqual(NAMES);
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/season-check.js');
    expect(window.EyeParts.other).toBe(1);
  });
});

describe('seasonOf', () => {
  const ed = app();
  it('puts December, January and February in Winter, named for the year it starts', () => {
    expect(ed.seasonOf('2026-12-18')).toEqual({ key: '2026-12', name: 'Winter', label: 'Winter 2026', start: '2026-12-01', end: '2027-02-28' });
    expect(ed.seasonOf('2027-01-05')).toEqual(ed.seasonOf('2026-12-01'));
    expect(ed.seasonOf('2027-02-28').key).toBe('2026-12');
  });
  it('knows a leap February', () => {
    expect(ed.seasonOf('2028-02-29').end).toBe('2028-02-29');
  });
  it('has Spring, Summer and Fall, three months each', () => {
    expect(ed.seasonOf('2026-03-01')).toEqual({ key: '2026-03', name: 'Spring', label: 'Spring 2026', start: '2026-03-01', end: '2026-05-31' });
    expect(ed.seasonOf('2026-08-31')).toEqual({ key: '2026-06', name: 'Summer', label: 'Summer 2026', start: '2026-06-01', end: '2026-08-31' });
    expect(ed.seasonOf('2026-11-30')).toEqual({ key: '2026-09', name: 'Fall', label: 'Fall 2026', start: '2026-09-01', end: '2026-11-30' });
  });
});

describe('seasonBefore', () => {
  const ed = app();
  it('steps back a season, over the turn of the year', () => {
    expect(ed.seasonBefore(ed.seasonOf('2026-12-18')).label).toBe('Fall 2026');
    expect(ed.seasonBefore(ed.seasonOf('2026-03-02')).label).toBe('Winter 2025');
    expect(ed.seasonBefore(ed.seasonOf('2026-06-01')).label).toBe('Spring 2026');
  });
});

describe('firstMondayOf', () => {
  const ed = app();
  it('is the day itself on a Monday, else the next Monday', () => {
    expect(ed.firstMondayOf('2026-06-01')).toBe('2026-06-01'); // a Monday
    expect(ed.firstMondayOf('2026-12-01')).toBe('2026-12-07'); // a Tuesday
    expect(ed.firstMondayOf('2026-03-01')).toBe('2026-03-02'); // a Sunday
    expect(ed.firstMondayOf('2027-02-27')).toBe('2027-03-01'); // over a month's end
  });
});

describe('setting a prompt aside', () => {
  it('sets it aside once, and saves', () => {
    const ed = app();
    ed.setPromptAside('season:2026-09');
    ed.setPromptAside('season:2026-09');
    expect(ed.state.promptsSetAside).toEqual(['season:2026-09']);
    expect(ed.promptAside('season:2026-09')).toBe(true);
    expect(ed.promptAside('dig:x')).toBe(false);
    expect(ed.saveState).toHaveBeenCalledTimes(1);
  });
  it('brings it back, and saves; nothing to bring back saves nothing', () => {
    const ed = app({ promptsSetAside: ['a', 'b'] });
    ed.bringPromptBack('c');
    expect(ed.saveState).not.toHaveBeenCalled();
    ed.bringPromptBack('a');
    expect(ed.state.promptsSetAside).toEqual(['b']);
    expect(ed.saveState).toHaveBeenCalledTimes(1);
  });
  it('copes with a list never made', () => {
    const ed = app({ promptsSetAside: undefined });
    expect(ed.promptAside('a')).toBe(false);
    ed.bringPromptBack('a');
    ed.setPromptAside('a');
    expect(ed.state.promptsSetAside).toEqual(['a']);
  });
});

describe('seasonCheckDue', () => {
  const fall = [shot('Rooftop', '2026-10-02')];
  it('is last season from the first Monday of this one, when it has shoots', () => {
    expect(app({ shoots: fall }, '2026-12-07').seasonCheckDue().label).toBe('Fall 2026');
    expect(app({ shoots: fall }, '2027-02-28').seasonCheckDue().label).toBe('Fall 2026');
  });
  it('waits until that first Monday', () => {
    expect(app({ shoots: fall }, '2026-12-06').seasonCheckDue()).toBe(null);
  });
  it('is nothing when last season had nothing shot', () => {
    expect(app({ shoots: [shot('Planned', '2026-10-02', { status: 'planning' }), shot('Before', '2026-08-31'), shot('Now', '2026-12-01'), { id: 'x', title: 'x', status: 'delivered' }] }).seasonCheckDue()).toBe(null);
  });
  it('counts shoots on the season\'s first and last days', () => {
    expect(app({ shoots: [shot('First', '2026-09-01')] }).seasonCheckDue()).not.toBe(null);
    expect(app({ shoots: [shot('Last', '2026-11-30')] }).seasonCheckDue()).not.toBe(null);
  });
  it('is nothing once answered or set aside', () => {
    expect(app({ shoots: fall, journalEntries: [{ kind: 'season', season: '2026-09' }] }).seasonCheckDue()).toBe(null);
    expect(app({ shoots: fall, promptsSetAside: ['season:2026-09'] }).seasonCheckDue()).toBe(null);
  });
  it('is still due when another season, or another kind of entry, was answered', () => {
    expect(app({ shoots: fall, journalEntries: [{ kind: 'season', season: '2026-06' }, { kind: 'pattern', season: '2026-09' }] }).seasonCheckDue()).not.toBe(null);
  });
});

describe('seasonTakesMonday', () => {
  const fall = [shot('Rooftop', '2026-10-02')];
  it('takes the first Monday of the season, when a check-in is due', () => {
    expect(app({ shoots: fall }, '2026-12-07').seasonTakesMonday()).toBe(true);
  });
  it('leaves every other Monday to the brief', () => {
    expect(app({ shoots: fall }, '2026-12-14').seasonTakesMonday()).toBe(false);
  });
  it('leaves the first Monday to the brief when nothing is due', () => {
    expect(app({}, '2026-12-07').seasonTakesMonday()).toBe(false);
  });
});

describe('seasonsOpen', () => {
  it('lists the past year\'s seasons with shoots and no check-in, newest first, set aside or not', () => {
    const ed = app({
      shoots: [shot('Fall', '2026-10-02'), shot('Summer', '2026-07-02'), shot('Spring', '2026-04-02'), shot('Winter', '2026-01-10'), shot('Old', '2025-11-10'), shot('Now', '2026-12-03')],
      journalEntries: [{ kind: 'season', season: '2026-06' }],
      promptsSetAside: ['season:2026-03'],
    }, '2026-12-03');
    expect(ed.seasonsOpen().map(s => s.label)).toEqual(['Fall 2026', 'Spring 2026', 'Winter 2025']);
  });
  it('is empty with nothing shot', () => {
    expect(app().seasonsOpen()).toEqual([]);
  });
});

describe('seasonFacts', () => {
  const fall = { key: '2026-09', start: '2026-09-01', end: '2026-11-30' };
  it('lists the season\'s lessons, oldest first, marking the ones that came back', () => {
    const ed = app({ shoots: [
      shot('Late', '2026-11-20', { lessonsLearned: ' Light earlier. ', lessonEcho: 'Early' }),
      shot('Early', '2026-09-03', { lessonsLearned: 'Bring tape' }),
      shot('Quiet', '2026-10-01', { lessonsLearned: '  ' }),
      shot('Out', '2026-12-02', { lessonsLearned: 'Not this season' }),
    ] });
    expect(ed.seasonFacts(fall, []).lessons).toEqual([
      { shootId: 'Early', name: 'Early', text: 'Bring tape', again: false },
      { shootId: 'Late', name: 'Late', text: 'Light earlier.', again: true },
    ]);
    expect(ed.seasonFacts(fall, []).shoots.map(s => s.id)).toEqual(['Early', 'Quiet', 'Late']);
  });
  it('lists the ideas tried in the season, whatever shoot they were on', () => {
    const ed = app({ shoots: [
      shot('Dock', '2026-08-01', { triedIdeas: [
        { id: 'i1', name: ' Mirror ', at: '2026-09-01T10:00:00Z', how: ' Worked ' },
        { id: 'i2', name: '', at: '2026-11-30T23:00:00Z' },
        { id: 'i3', name: 'Too late', at: '2026-12-01T00:00:00Z' },
        { id: 'i4', name: 'Too early', at: '2026-08-31' },
        null,
      ] }),
      { id: 'Bare', title: 'Bare' },
    ] });
    expect(ed.seasonFacts(fall, []).tried).toEqual([
      { name: 'Mirror', shootName: 'Dock', how: 'Worked' },
      { name: 'An idea', shootName: 'Dock', how: '' },
    ]);
  });
  it('lists the ideas from Ref untried three months on', () => {
    const ed = app({ shoots: [shot('Dock', '2026-10-01', { triedIdeas: [{ id: 'tried', at: '2026-10-01' }] })] }, '2026-12-07');
    const ideas = [
      { id: 'old', name: 'Old one', createdAt: '2026-09-08T09:00:00Z' }, // 90 days before, to the day
      { id: 'young', name: 'Young one', createdAt: '2026-09-09T09:00:00Z' },
      { id: 'tried', name: 'Tried one', createdAt: '2026-01-01' },
      { id: 'undated', name: 'No date', createdAt: '' },
      { id: 'nodate', name: 'Missing' },
      null,
    ];
    expect(ed.seasonFacts(fall, ideas).waiting).toEqual(['Old one']);
    expect(ed.seasonFacts(fall, undefined).waiting).toEqual([]);
  });
  it('brings back the stretch picked last season', () => {
    const ed = app({ journalEntries: [
      { kind: 'pattern', season: '2026-06', answers: { stretch: 'Not this' } },
      { kind: 'season', season: '2026-03', answers: { stretch: 'Nor this' } },
      { kind: 'season', season: '2026-06', answers: { stretch: ' Shoot film ' } },
    ] });
    expect(ed.seasonFacts(fall, []).lastStretch).toBe('Shoot film');
    expect(app({ journalEntries: [{ kind: 'season', season: '2026-06' }] }).seasonFacts(fall, []).lastStretch).toBe('');
    expect(app().seasonFacts(fall, []).lastStretch).toBe('');
  });
});

describe('seasonEntry', () => {
  const ed = app();
  const fall = { key: '2026-09', label: 'Fall 2026' };
  it('makes a Season check-in entry, its words a page of their own', () => {
    expect(ed.seasonEntry(fall, { lessons: ' Light early ', ideas: '', final: 'The dock one', stretch: ' Film ' }, { shootId: 'Dock', index: '2' })).toEqual({
      id: 'new-id',
      kind: 'season',
      season: '2026-09',
      title: 'Fall 2026 check-in',
      body: 'What kept coming up: Light early\n\nMost like me: The dock one\n\nOne stretch for next season: Film',
      tags: [],
      createdAt: '2026-12-07',
      answers: { lessons: 'Light early', ideas: '', final: 'The dock one', stretch: 'Film' },
      finalPick: { shootId: 'Dock', index: 2 },
    });
  });
  it('keeps the ideas answer too, and no final when none was picked', () => {
    const e = ed.seasonEntry(fall, { ideas: 'Mirror' }, null);
    expect(e.body).toBe('Ideas I tried: Mirror');
    expect(e.finalPick).toBe(null);
    expect(ed.seasonEntry(fall, {}, { shootId: '' }).finalPick).toBe(null);
    expect(ed.seasonEntry(fall, {}, { shootId: 'x' }).finalPick).toEqual({ shootId: 'x', index: 0 });
  });
  it('copes with no answers at all', () => {
    const e = ed.seasonEntry(fall, undefined, undefined);
    expect(e.body).toBe('');
    expect(e.answers).toEqual({ lessons: '', ideas: '', final: '', stretch: '' });
  });
});
