// the-eye/components/sync-shape.js: The Eye's notebook as the lists sync
// carries, and back.
import { describe, it, expect, beforeEach, vi } from 'vitest';

delete window.EyeParts;
await import('../../../the-eye/components/sync-shape.js');

const ed = {};
window.EyeParts.addSyncShape(ed);

describe('addSyncShape', () => {
  it('adds the lists sync carries and its helpers', () => {
    expect(Object.keys(ed)).toEqual(['SYNC_STORES', 'syncLists', 'fromSyncLists', 'syncFresh', 'syncBusy', 'syncWhy', 'syncHoldOff', 'photosHoldOff']);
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

// A page as sync sees it: the focused element and the open popups (ids).
const fakePage = (active, open = false) => {
  const ids = open === true ? ['someOverlay'] : (open || []);
  return { activeElement: active, querySelectorAll: (sel) => (sel === '.modal-overlay:not([hidden])' ? ids.map(id => ({ id })) : []) };
};

describe('syncBusy', () => {
  const page = fakePage;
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
  const page = fakePage;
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

// Bug, 9 Dec: Penelope's edits to Kristen Lorello's shoot on the Mac app never
// left the Mac. Its shoot page was left open (and The Eye reopens it by
// itself), and WebKit kept the cursor in a time box after its popup closed, so
// every sync turn was skipped for two days.
describe('syncWhy', () => {
  const shown = (tagName) => ({ tagName, closest: () => null });
  const hiddenBox = (tagName) => ({ tagName, closest: (sel) => (sel === '[hidden]' ? {} : null) });
  it('is null when nothing is open and no box has the cursor', () => {
    expect(ed.syncWhy(fakePage(null))).toBe(null);
    expect(ed.syncWhy(fakePage(shown('BODY')))).toBe(null);
    expect(ed.syncWhy(fakePage(shown('INPUTS')))).toBe(null);
    expect(ed.syncWhy(fakePage(shown('XSELECT')))).toBe(null);
  });
  it('is typing while a box on screen has the cursor', () => {
    expect(ed.syncWhy(fakePage(shown('INPUT')))).toBe('typing');
    expect(ed.syncWhy(fakePage(shown('TEXTAREA'), ['shootModalOverlay']))).toBe('typing');
  });
  it('a box hidden with its popup does not count as typing (WebKit keeps the cursor there)', () => {
    expect(ed.syncWhy(fakePage(hiddenBox('INPUT')))).toBe(null);
    expect(ed.syncWhy(fakePage(hiddenBox('SELECT'), ['shootModalOverlay']))).toBe('shoot');
  });
  it('is shoot when only a shoot page is open', () => {
    expect(ed.syncWhy(fakePage(shown('BUTTON'), ['shootModalOverlay']))).toBe('shoot');
  });
  it('is popup when any other popup is open, with or without the shoot page', () => {
    expect(ed.syncWhy(fakePage(null, ['talentModalOverlay']))).toBe('popup');
    expect(ed.syncWhy(fakePage(null, ['shootModalOverlay', 'talentModalOverlay']))).toBe('popup');
    expect(ed.syncWhy(fakePage(null, ['']))).toBe('popup');
  });
  it('works on the real page: a focused box inside a closed popup is not typing', () => {
    document.body.innerHTML = '<div id="shootModalOverlay" class="modal-overlay"><div id="sub"><input id="t"></div></div><div id="other" class="modal-overlay" hidden></div>';
    document.getElementById('t').focus();
    expect(ed.syncWhy(document)).toBe('typing');
    document.getElementById('sub').hidden = true;
    expect(document.activeElement.id).toBe('t');
    expect(ed.syncWhy(document)).toBe('shoot');
    document.getElementById('shootModalOverlay').hidden = true;
    expect(ed.syncWhy(document)).toBe(null);
    document.getElementById('other').hidden = false;
    expect(ed.syncWhy(document)).toBe('popup');
  });
});

describe('syncHoldOff with a shoot page open', () => {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const open = fakePage(null, ['shootModalOverlay']);
  const lists = (a, b) => ({ shoots: [{ id: 'k', category: a }, { id: 'j', status: b }], settings: [] });
  it('takes in a pull that leaves the open shoot as it is', () => {
    expect(ed.syncHoldOff(open, lists('portfolio', 'editing'), lists('portfolio', 'editing'), same, lists('portfolio', 'delivered'), 'k')).toBe(false);
  });
  it('holds a pull that changes the open shoot', () => {
    expect(ed.syncHoldOff(open, lists('portfolio', 'editing'), lists('portfolio', 'editing'), same, lists('test', 'editing'), 'k')).toBe(true);
  });
  it('finds the open shoot wherever it is in the list', () => {
    expect(ed.syncHoldOff(open, lists('p', 'editing'), lists('p', 'editing'), same, lists('p', 'delivered'), 'j')).toBe(true);
  });
  it('holds a pull that takes the open shoot away', () => {
    expect(ed.syncHoldOff(open, lists('p', 'e'), lists('p', 'e'), same, { shoots: [{ id: 'j', status: 'e' }] }, 'k')).toBe(true);
  });
  it('holds when it does not know which shoot is open', () => {
    expect(ed.syncHoldOff(open, lists('p', 'e'), lists('p', 'e'), same, lists('p', 'd'), null)).toBe(true);
  });
  it('a new shoot not saved yet (on neither side) is left alone', () => {
    expect(ed.syncHoldOff(open, lists('p', 'e'), lists('p', 'e'), same, lists('p', 'd'), 'new')).toBe(false);
  });
  it('a pull with no lists, or shoots that are not a list, holds when the open shoot was here', () => {
    expect(ed.syncHoldOff(open, lists('p', 'e'), lists('p', 'e'), same, null, 'k')).toBe(true);
    expect(ed.syncHoldOff(open, lists('p', 'e'), lists('p', 'e'), same, { shoots: 'x' }, 'k')).toBe(true);
    expect(ed.syncHoldOff(open, lists('p', 'e'), lists('p', 'e'), same, { shoots: [null, { id: 'k', category: 'p' }] }, 'k')).toBe(false);
  });
  it('odd lists (no shoots) are read as none', () => {
    expect(ed.syncHoldOff(open, { settings: [] }, { settings: [] }, same, {}, 'k')).toBe(false);
    expect(ed.syncHoldOff(open, { shoots: [null] }, { shoots: [null] }, same, { shoots: 'x' }, 'k')).toBe(false);
  });
  it('still holds when something was saved during the sync', () => {
    expect(ed.syncHoldOff(open, lists('p', 'e'), lists('q', 'e'), same, lists('p', 'd'), 'k')).toBe(true);
  });
});

// Starky, 22 Dec: opening the app is enough, with no page to close first.
describe('syncHoldOff with a shoot page open and nothing unsaved on it', () => {
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const lists = (a, b) => ({ shoots: [{ id: 'k', c: a }, { id: 'j', c: b }], settings: [] });
  const was = lists('p', 'e');
  const hold = (doc, data, free = true, id = 'k', now = was) => ed.syncHoldOff(doc, was, now, same, data, id, free);
  const open = fakePage(null, ['shootModalOverlay']);
  const box = (on, ids = ['shootModalOverlay']) => fakePage({ tagName: 'TEXTAREA', closest: sel => (sel === '#shootModalOverlay' && on ? {} : null) }, ids);
  it('takes in a change to the open shoot', () => { expect(hold(open, lists('q', 'e'))).toBe(false); });
  it('still waits when the page has something unsaved', () => { expect(hold(open, lists('q', 'e'), false)).toBe(true); });
  it('still waits when the open shoot was deleted on the other device', () => { expect(hold(open, { shoots: [was.shoots[1]] })).toBe(true); });
  it('typing on the page holds back that shoot only', () => {
    expect(hold(box(true), lists('q', 'e'))).toBe(true);
    expect(hold(box(true), lists('p', 'x'))).toBe(false);
  });
  it('typing anywhere else, or on the page under a popup, holds everything', () => {
    expect(hold(box(false), lists('p', 'x'))).toBe(true);
    expect(hold(box(true, ['shootModalOverlay', 'talentModalOverlay']), lists('p', 'x'))).toBe(true);
  });
  it('something saved here meanwhile, a popup, or no known shoot: waits', () => {
    expect(hold(open, lists('q', 'e'), true, 'k', lists('z', 'e'))).toBe(true);
    expect(hold(fakePage(null, ['shootModalOverlay', 'x']), lists('q', 'e'))).toBe(true);
    expect(hold(open, lists('q', 'e'), true, null)).toBe(true);
  });
});

describe('photosHoldOff', () => {
  beforeEach(() => {
    document.body.innerHTML = `<input id="list"><div id="shootModalOverlay" class="modal-overlay"><input id="title"></div>
      <div id="pop" class="modal-overlay" hidden><input id="inPop"></div><div id="imageViewerOverlay" hidden></div>`;
  });
  const show = (id, on = true) => { document.getElementById(id).hidden = !on; };
  it('photos come in with a shoot page open, even while typing on it', () => {
    expect(ed.photosHoldOff(document)).toBe(false);
    document.getElementById('title').focus();
    expect(ed.photosHoldOff(document)).toBe(false);
  });
  it('they wait for a popup, or a photo open full screen', () => {
    show('pop');
    expect(ed.photosHoldOff(document)).toBe(true);
    document.getElementById('inPop').focus();
    expect(ed.photosHoldOff(document)).toBe(true);
    show('pop', false);
    show('imageViewerOverlay');
    expect(ed.photosHoldOff(document)).toBe(true);
  });
  it('they wait while a box outside the page is being typed in', () => {
    document.getElementById('list').focus();
    expect(ed.photosHoldOff(document)).toBe(true);
  });
  it('a page with none of these on it', () => {
    document.body.innerHTML = '';
    expect(ed.photosHoldOff(document)).toBe(false);
    expect(ed.photosHoldOff(fakePage(null))).toBe(false);
  });
});
