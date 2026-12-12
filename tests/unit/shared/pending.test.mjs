// shared/data/pending.js: the list, what's pending in every notebook plus
// your own items (round 2, list/) (window.DFPending).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadDFData } from './_env.mjs';

let D;
let P;
let W;
const NOW = new Date(2026, 10, 15, 15, 0, 0).getTime();
beforeEach(async () => {
  D = await loadDFData();
  P = window.DFPending;
  W = window.DFWaiting;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

const link = (id, type, toApp, more = {}) => D.saveLink({ id, type, toApp, fromApp: 'the-eye', createdAt: new Date(NOW).toISOString(), ...more });

describe('your own items', () => {
  it('are one list in the suite and one per notebook on its own', () => {
    expect(P.yoursKey('ref', true)).toBe('df-yours');
    expect(P.yoursKey(null, true)).toBe('df-yours');
    expect(P.yoursKey('ref', false)).toBe('df-yours-ref');
    expect(P.yoursKey('the-eye', false)).toBe('df-yours-the-eye');
  });
  it('go in at the top, trimmed, with an id and when', () => {
    const a = P.addYours('df-yours', '  Call the print shop  ');
    const b = P.addYours('df-yours', 'Book the studio', new Date(NOW + 1000));
    expect(a).toEqual({ id: expect.stringMatching(/^y/), title: 'Call the print shop', at: new Date(NOW).toISOString() });
    expect(b.id).not.toBe(a.id);
    expect(P.readYours('df-yours')).toEqual([b, a]);
    expect(P.readYours('df-yours-ref')).toEqual([]);
  });
  it('keep at most 200 characters, and nothing for empty words', () => {
    expect(P.addYours('df-yours', 'x'.repeat(200)).title).toHaveLength(200);
    expect(P.addYours('df-yours', 'y'.repeat(201)).title).toBe('y'.repeat(200));
    expect(P.addYours('df-yours', '   ')).toBe(null);
    expect(P.addYours('df-yours', null)).toBe(null);
    expect(P.addYours('df-yours', undefined)).toBe(null);
    expect(P.readYours('df-yours')).toHaveLength(2);
  });
  it('leave for good on DONE, and only that one', () => {
    const a = P.addYours('df-yours', 'One');
    const b = P.addYours('df-yours', 'Two');
    expect(P.doneYours('df-yours', a.id)).toBe(true);
    expect(P.readYours('df-yours')).toEqual([b]);
    expect(P.doneYours('df-yours', 'nobody')).toBe(true);
    expect(P.readYours('df-yours')).toEqual([b]);
  });
  it('read as nothing, or only the good ones, when what is kept is broken', () => {
    localStorage.setItem('df-yours', '{not json');
    expect(P.readYours('df-yours')).toEqual([]);
    localStorage.setItem('df-yours', JSON.stringify({ id: 'x' }));
    expect(P.readYours('df-yours')).toEqual([]);
    localStorage.setItem('df-yours', JSON.stringify([
      null, 'x', { id: '', title: 'No id' }, { id: 7, title: 'Number id' }, { id: 'a', title: '  ' },
      { id: 'b', title: '  Kept  ', at: 5 }, { id: 'c', title: 'z'.repeat(250), at: '2026-11-15T10:00:00.000Z' },
    ]));
    expect(P.readYours('df-yours')).toEqual([
      { id: 'b', title: 'Kept', at: '' },
      { id: 'c', title: 'z'.repeat(200), at: '2026-11-15T10:00:00.000Z' },
    ]);
  });
  it('say nothing was kept when storage fails, and tell the buttons only when it was', () => {
    const heard = vi.fn();
    window.addEventListener(P.EVENT, heard);
    P.addYours('df-yours', 'Kept');
    expect(heard).toHaveBeenCalledTimes(1);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    expect(P.addYours('df-yours', 'Lost')).toBe(null);
    expect(P.doneYours('df-yours', 'x')).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
    P.changed();
    window.removeEventListener(P.EVENT, heard);
    expect(heard).toHaveBeenCalledTimes(2);
    expect(P.EVENT).toBe('df-pending');
  });
});

describe('when a shoot was set for', () => {
  it('says yesterday, a weekday within the week, or the date', () => {
    expect(P.setForWords('2026-11-14', '2026-11-15')).toBe('yesterday');
    expect(P.setForWords('2026-11-13', '2026-11-15')).toBe('Friday');
    expect(P.setForWords('2026-11-09', '2026-11-15')).toBe('Monday');
    expect(P.setForWords('2026-11-08', '2026-11-15')).toBe('8 Nov');
    expect(P.setForWords('2026-11-15', '2026-11-15')).toBe('15 Nov');
    expect(P.setForWords('2026-01-03', '2026-11-15')).toBe('3 Jan');
  });
  it('adds the year only when it is another one, and counts days across the new year and a clock change', () => {
    expect(P.setForWords('2025-12-30', '2026-01-02')).toBe('Tuesday');
    expect(P.setForWords('2025-12-20', '2026-01-02')).toBe('20 Dec 2025');
    expect(P.setForWords('2026-10-24', '2026-10-25')).toBe('yesterday');
    expect(P.setForWords('2026-03-28', '2026-03-29')).toBe('yesterday');
  });
});

describe("a notebook row's line", () => {
  it('says how long ago a deadline went by, in crimson, and never less than a day', () => {
    expect(P.lineOf({ late: '2026-11-12', line: 'x' }, '2026-11-15')).toEqual({ line: '3 days past its deadline', overdue: true });
    expect(P.lineOf({ late: '2026-11-14' }, '2026-11-15')).toEqual({ line: '1 day past its deadline', overdue: true });
    expect(P.lineOf({ late: '2026-11-15' }, '2026-11-15')).toEqual({ line: '1 day past its deadline', overdue: true });
    expect(P.lineOf({ late: '2026-11-16' }, '2026-11-15')).toEqual({ line: '1 day past its deadline', overdue: true });
    expect(P.lineOf({ late: '2025-12-31' }, '2026-01-02')).toEqual({ line: '2 days past its deadline', overdue: true });
  });
  it('asks whether a shoot happened once its day has gone, else keeps its own line', () => {
    expect(P.lineOf({ set: '2026-11-13', line: 'Shoot day' }, '2026-11-15')).toEqual({ line: 'Did it happen? It was set for Friday', overdue: false });
    expect(P.lineOf({ line: 'From The Eye, today' }, '2026-11-15')).toEqual({ line: 'From The Eye, today', overdue: false });
    expect(P.lineOf({}, '2026-11-15')).toEqual({ line: '', overdue: false });
    expect(P.lineOf({ late: '2026-11-14', set: '2026-11-13' }, '2026-11-15').overdue).toBe(true);
  });
});

describe("the sheet's groups", () => {
  const byApp = {
    ref: [{ kind: 'handoff', title: 'Shooting with Dana', line: 'From Rounds, today' }],
    'contact-sheet': [{ kind: 'own', title: 'Holiday prints', line: 'Not finished', late: '2026-11-13' }],
    rounds: [],
    'the-eye': [{ kind: 'own', title: 'Garden', line: 'Shoot day', set: '2026-11-14' }],
  };
  it('put yours first, then the notebook you are in, then the rest in the shelf order', () => {
    const groups = P.groupsOf({ yours: [{ id: 'a', title: 'Call the shop', at: '' }], byApp, here: 'contact-sheet', today: '2026-11-15' });
    expect(groups.map((g) => g.id)).toEqual(['yours', 'contact-sheet', 'ref', 'the-eye']);
    expect(groups.map((g) => g.name)).toEqual(['Yours', 'Layouts', 'Ref', 'The Eye']);
    expect(groups[0].rows).toEqual([{ kind: 'yours', id: 'a', title: 'Call the shop' }]);
    expect(groups[1].rows[0]).toMatchObject({ title: 'Holiday prints', line: '2 days past its deadline', overdue: true });
    expect(groups[3].rows[0]).toMatchObject({ line: 'Did it happen? It was set for yesterday', overdue: false });
    expect(P.countOf(groups)).toBe(4);
  });
  it("follow the shelf's order on the shelf, and show nothing when nothing is pending", () => {
    expect(P.groupsOf({ byApp, here: 'shelf', today: '2026-11-15' }).map((g) => g.id)).toEqual(['ref', 'the-eye', 'contact-sheet']);
    expect(P.groupsOf({ byApp, today: '2026-11-15' }).map((g) => g.id)).toEqual(['ref', 'the-eye', 'contact-sheet']);
    expect(P.groupsOf()).toEqual([]);
    expect(P.countOf([])).toBe(0);
    expect(P.countWords(0)).toBe('Pending: nothing');
    expect(P.countWords(1)).toBe('Pending: 1 thing');
    expect(P.countWords(7)).toBe('Pending: 7 things');
    expect(P.ORDER).toEqual(['ref', 'the-eye', 'contact-sheet', 'rounds']);
    expect(P.NAMES['contact-sheet']).toBe('Layouts');
  });
});

describe('gathering', () => {
  it('in the suite: hand-offs and own items from every notebook, and yours', async () => {
    await link('1', 'new-client', 'ref', { fromApp: 'rounds', name: 'Dana Ortiz' });
    W.publishWaiting('rounds', [{ title: 'June Park', line: 'Say hello', from: '2026-11-15', until: '2026-11-15', params: { person: 'p1', move: 1 } }]);
    W.publishWaiting('the-eye', [{ title: 'Garden', line: 'Shoot day', from: '2026-11-16' }]);
    P.addYours('df-yours', 'Call the shop');
    P.addYours('df-yours-ref', 'Not in the suite');
    const { groups, count } = await P.gather({ here: 'rounds' });
    expect(count).toBe(3);
    expect(groups.map((g) => g.id)).toEqual(['yours', 'rounds', 'ref']);
    expect(groups[0].rows.map((r) => r.title)).toEqual(['Call the shop']);
    expect(groups[1].rows[0]).toMatchObject({ kind: 'own', title: 'June Park', line: 'Say hello', params: { person: 'p1', move: 1 } });
    expect(groups[2].rows[0]).toMatchObject({ kind: 'handoff', title: 'Shooting with Dana Ortiz', params: { at: 'incoming' } });
    expect((await P.gather({ today: '2026-11-16' })).count).toBe(3);
    expect((await P.gather({ today: '2026-11-16' })).groups.map((g) => g.id)).toEqual(['yours', 'ref', 'the-eye']);
  });
  it('on its own: only its own items and its own list, no hand-offs', async () => {
    await link('1', 'finals', 'contact-sheet', { title: 'Garden', postIds: ['a'] });
    W.publishWaiting('contact-sheet', [{ title: 'Holiday prints', line: 'Not finished', from: '2026-11-01', late: '2026-11-10' }]);
    W.publishWaiting('rounds', [{ title: 'June Park', from: '2026-11-15' }]);
    P.addYours('df-yours', 'The suite list');
    P.addYours('df-yours-contact-sheet', 'Order frames');
    const { groups, count } = await P.gather({ here: 'contact-sheet', suite: false });
    expect(count).toBe(2);
    expect(groups.map((g) => g.id)).toEqual(['yours', 'contact-sheet']);
    expect(groups[0].rows[0].title).toBe('Order frames');
    expect(groups[1].rows).toEqual([expect.objectContaining({ kind: 'own', title: 'Holiday prints', line: '5 days past its deadline', overdue: true, params: null })]);
  });
  it("leaves a notebook out when reading it fails, or when the waiting part isn't there", async () => {
    W.publishWaiting('rounds', [{ title: 'June Park', from: '2026-11-15' }]);
    vi.spyOn(W, 'waitingIn').mockImplementation(async (app) => { if (app === 'ref') throw new Error('no db'); return []; });
    expect((await P.gather({ here: 'ref' })).count).toBe(0);
    const saved = window.DFWaiting;
    window.DFWaiting = undefined;
    P.addYours('df-yours', 'Still here');
    const { groups, count } = await P.gather();
    window.DFWaiting = saved;
    expect(count).toBe(1);
    expect(groups.map((g) => g.id)).toEqual(['yours']);
  });
});
