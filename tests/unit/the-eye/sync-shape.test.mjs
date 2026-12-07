// the-eye/components/sync-shape.js: The Eye's notebook as the lists sync
// carries, and back.
import { describe, it, expect, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/sync-shape.js');

const ed = {};
window.EyeParts.addSyncShape(ed);

describe('addSyncShape', () => {
  it('adds the lists sync carries and its three helpers', () => {
    expect(Object.keys(ed)).toEqual(['SYNC_STORES', 'syncLists', 'fromSyncLists', 'syncFresh', 'syncBusy', 'syncHoldOff']);
    expect(ed.SYNC_STORES).toEqual(['shoots', 'projects', 'journalEntries', 'frameworks', 'settings']);
  });
  it('keeps the parts already on window.EyeParts', async () => {
    window.EyeParts.other = 1;
    vi.resetModules();
    await import('../../../the-eye/components/sync-shape.js');
    expect(window.EyeParts.other).toBe(1);
    expect(typeof window.EyeParts.addSyncShape).toBe('function');
  });
});

const STATE = {
  shoots: [{ id: 's1', title: 'Rooftop', projectPhoto: 'data:big', talents: [{ id: 't1', name: 'Mo', photo: 'data:face' }], whatWentRight: 'Light' }],
  projects: [{ id: 'p1', name: 'Lumen' }],
  journalEntries: [{ id: 'j1', text: 'Week one' }],
  frameworks: [{ id: 'f1', name: 'Visual Language', tags: ['Noir'] }],
  titleDisplayMode: 'title',
  presentation: { color: 'mango' },
  defaultCountry: 'US',
  dismissedLocationKeys: ['a'],
  dismissedTeamMemberKeys: [],
  dismissedTalentKeys: [],
  dismissedLightingSetupKeys: [],
  photographer: { name: 'Starky' },
  selectsReminder: '',
};

describe('syncLists', () => {
  it('cuts the notebook into lists, with every single value a setting', () => {
    const d = ed.syncLists(STATE);
    expect(d.projects).toEqual(STATE.projects);
    expect(d.journalEntries).toEqual(STATE.journalEntries);
    expect(d.frameworks).toEqual(STATE.frameworks);
    expect(d.settings).toEqual([
      { id: 'titleDisplayMode', value: 'title' }, { id: 'presentation', value: { color: 'mango' } }, { id: 'defaultCountry', value: 'US' },
      { id: 'dismissedLocationKeys', value: ['a'] }, { id: 'dismissedTeamMemberKeys', value: [] }, { id: 'dismissedTalentKeys', value: [] },
      { id: 'dismissedLightingSetupKeys', value: [] }, { id: 'photographer', value: { name: 'Starky' } }, { id: 'selectsReminder', value: '' },
    ]);
  });
  it('leaves every photo out, and the notebook held in memory untouched', () => {
    const d = ed.syncLists(STATE);
    expect(d.shoots).toEqual([{ id: 's1', title: 'Rooftop', talents: [{ id: 't1', name: 'Mo' }], whatWentRight: 'Light' }]);
    expect(STATE.shoots[0].projectPhoto).toBe('data:big');
    expect(STATE.shoots[0].talents[0].photo).toBe('data:face');
  });
  it('an empty or missing notebook is empty lists and no settings', () => {
    const empty = { shoots: [], projects: [], journalEntries: [], frameworks: [], settings: [] };
    expect(ed.syncLists({})).toEqual(empty);
    expect(ed.syncLists(null)).toEqual(empty);
    expect(ed.syncLists({ shoots: 'x', projects: 3 })).toEqual(empty);
  });
});

describe('fromSyncLists', () => {
  it('puts the lists back over what was saved, keeping anything sync does not carry', () => {
    const saved = { ...STATE, somethingLocal: 1 };
    const data = ed.syncLists(STATE);
    data.shoots = [{ id: 's2', title: 'New' }];
    const out = ed.fromSyncLists(saved, data);
    expect(out.shoots).toEqual([{ id: 's2', title: 'New' }]);
    expect(out.somethingLocal).toBe(1);
    expect(out.defaultCountry).toBe('US');
    expect(saved.shoots[0].id).toBe('s1');
  });
  it('a setting the other side does not have is taken away', () => {
    const out = ed.fromSyncLists({ defaultCountry: 'US', selectsReminder: 'x' }, { settings: [{ id: 'selectsReminder', value: 'y' }] });
    expect(out).toEqual({ shoots: [], projects: [], journalEntries: [], frameworks: [], selectsReminder: 'y' });
  });
  it('round-trips a notebook (photos aside)', () => {
    const { shoots, ...rest } = STATE;
    const plain = { ...rest, shoots: ed.syncLists(STATE).shoots };
    expect(ed.fromSyncLists({}, ed.syncLists(STATE))).toEqual(plain);
  });
  it('nothing saved and odd lists: empty lists', () => {
    expect(ed.fromSyncLists(null, { shoots: 'x', settings: 'y' })).toEqual({ shoots: [], projects: [], journalEntries: [], frameworks: [] });
  });
});

describe('syncFresh', () => {
  it('a new notebook (only its starter framework) is fresh', () => {
    expect(ed.syncFresh({ shoots: [], projects: [], journalEntries: [], frameworks: [{ id: 'f' }], defaultCountry: 'US' })).toBe(true);
  });
  it('one shoot, project or Reflections entry is not', () => {
    expect(ed.syncFresh({ shoots: [{ id: 1 }] })).toBe(false);
    expect(ed.syncFresh({ projects: [{ id: 1 }] })).toBe(false);
    expect(ed.syncFresh({ journalEntries: [{ id: 1 }] })).toBe(false);
  });
  it('nothing at all, or odd values, is fresh', () => {
    expect(ed.syncFresh(null)).toBe(true);
    expect(ed.syncFresh({})).toBe(true);
    expect(ed.syncFresh({ shoots: 'abc' })).toBe(true);
  });
});

describe('syncBusy', () => {
  const page = (active, open = false) => ({ activeElement: active, querySelector: (sel) => (open && sel === '.modal-overlay:not([hidden])' ? {} : null) });
  it('is busy while a box has the cursor', () => {
    expect(ed.syncBusy(page({ tagName: 'INPUT' }))).toBe(true);
    expect(ed.syncBusy(page({ tagName: 'TEXTAREA' }))).toBe(true);
    expect(ed.syncBusy(page({ tagName: 'SELECT' }))).toBe(true);
    expect(ed.syncBusy(page({ tagName: 'DIV', isContentEditable: true }))).toBe(true);
  });
  it('is busy while a popup is open', () => {
    expect(ed.syncBusy(page({ tagName: 'BODY' }, true))).toBe(true);
  });
  it('is free otherwise', () => {
    expect(ed.syncBusy(page({ tagName: 'BODY' }))).toBe(false);
    expect(ed.syncBusy(page(null))).toBe(false);
    expect(ed.syncBusy(page({ tagName: 'BUTTON', isContentEditable: false }))).toBe(false);
    expect(ed.syncBusy(page({ tagName: 'MYINPUT' }))).toBe(false);
  });
  it('works on the real page', () => {
    document.body.innerHTML = '<div class="modal-overlay" hidden></div><input id="i">';
    expect(ed.syncBusy(document)).toBe(false);
    document.getElementById('i').focus();
    expect(ed.syncBusy(document)).toBe(true);
  });
});

// Bug, 7 Dec: the phone pulled the Mac's shot list while a shoot was being
// opened; the open page still held the old, empty list, and closing it saved
// that over the pull and sent it back out, wiping the Mac's shots.
describe('syncHoldOff', () => {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const page = (active, open = false) => ({ activeElement: active, querySelector: (sel) => (open && sel === '.modal-overlay:not([hidden])' ? {} : null) });
  const lists = (shotList) => ({ shoots: [{ id: 's1', shotList }], settings: [] });
  it('lets the pull in when nothing changed and nothing is open', () => {
    expect(ed.syncHoldOff(page({ tagName: 'BODY' }), lists([]), lists([]), same)).toBe(false);
  });
  it('holds the pull while a shoot page or popup opened during the sync', () => {
    expect(ed.syncHoldOff(page({ tagName: 'BODY' }, true), lists([]), lists([]), same)).toBe(true);
  });
  it('holds the pull while a box got the cursor during the sync', () => {
    expect(ed.syncHoldOff(page({ tagName: 'TEXTAREA' }), lists([]), lists([]), same)).toBe(true);
  });
  it('holds the pull when something was saved here during the sync', () => {
    expect(ed.syncHoldOff(page(null), lists([]), lists([{ text: 'New shot' }]), same)).toBe(true);
  });
  it('holds the pull when it never read this notebook (bad input)', () => {
    expect(ed.syncHoldOff(page(null), null, lists([]), same)).toBe(true);
    expect(ed.syncHoldOff(page(null), undefined, undefined, same)).toBe(true);
  });
  it('treats an empty notebook read and kept the same as unchanged', () => {
    expect(ed.syncHoldOff(page(null), { shoots: [] }, { shoots: [] }, same)).toBe(false);
  });
  it('compares a very large notebook', () => {
    const many = (n) => ({ shoots: Array.from({ length: 2000 }, (_, i) => ({ id: `s${i}`, shotList: [] })).concat(n ? [{ id: 'x' }] : []) });
    expect(ed.syncHoldOff(page(null), many(0), many(0), same)).toBe(false);
    expect(ed.syncHoldOff(page(null), many(0), many(1), same)).toBe(true);
  });
});
