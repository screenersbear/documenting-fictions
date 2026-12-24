// the-eye/data/other-window.js: The Eye open in two windows. A window left
// open used to write its old copy over what the other had saved (24 Dec).
import { describe, it, expect, beforeEach, vi } from 'vitest';

const KEY = 'dailies_state_v1';
delete window.EyeParts;
delete window.DFSyncParts;
await import('../../../the-eye/data/other-window.js');
await import('../../../shared/data/sync-merge.js');
await import('../../../the-eye/components/sync-shape.js');

const shoot = (id, more = {}) => ({ id, title: id, notes: '', ...more });
const kept = () => JSON.parse(localStorage.getItem(KEY));

// One window: what it holds, and a save that does what save.js does.
function windowOf() {
  const ed = {
    STORAGE_KEY: KEY,
    currentShootId: null,
    shootModalOverlay: { hidden: true },
    shootPageFree: () => true,
    stripPhotos: (k, v) => (k === 'projectPhoto' ? undefined : v),
    loadState: (raw = localStorage.getItem(KEY)) => ({ shoots: [], projects: [], journalEntries: [], frameworks: [], ...JSON.parse(raw || '{}') }),
    carryPhotosOver: (from, to) => to.shoots.forEach((s) => { const had = from.shoots.find((x) => x.id === s.id); if (had && had.projectPhoto) s.projectPhoto = had.projectPhoto; }),
    renderAll: vi.fn(), refreshOpenShoot: vi.fn(), hydratePhotos: vi.fn(async () => false),
  };
  window.EyeParts.addSyncShape(ed);
  window.EyeParts.addOtherWindow(ed);
  ed.state = ed.loadState();
  ed.noteKept(localStorage.getItem(KEY), JSON.stringify(ed.state, ed.stripPhotos));
  ed.save = () => {
    ed.takeOtherWindow();
    const text = JSON.stringify(ed.state, ed.stripPhotos);
    localStorage.setItem(KEY, text);
    ed.noteKept(text);
  };
  return ed;
}
beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.setItem(KEY, JSON.stringify({ shoots: [shoot('a'), shoot('b')], projects: [], journalEntries: [] }));
});

describe('savedElsewhere', () => {
  it('only once another window has saved', () => {
    const [one, two] = [windowOf(), windowOf()];
    expect(one.savedElsewhere()).toBe(false);
    two.state.shoots.push(shoot('c'));
    two.save();
    expect(one.savedElsewhere()).toBe(true);
    expect(two.savedElsewhere()).toBe(false);
  });
  it('an erased notebook is not a save, nor is anything before the first look', () => {
    const one = windowOf();
    localStorage.removeItem(KEY);
    expect(one.savedElsewhere()).toBe(false);
    const ed = {};
    window.EyeParts.addOtherWindow(ed);
    expect(ed.savedElsewhere()).toBe(false);
  });
  it('the first save of an empty notebook counts', () => {
    localStorage.removeItem(KEY);
    const [one, two] = [windowOf(), windowOf()];
    two.state.shoots.push(shoot('first'));
    two.save();
    expect(one.savedElsewhere()).toBe(true);
  });
});

describe('takeOtherWindow', () => {
  it('a save from a window left open keeps the shoots made in the other', () => {
    const [old, busy] = [windowOf(), windowOf()];
    busy.state.shoots.push(shoot('new', { notes: 'a whole plan' }));
    busy.state.shoots[0].notes = 'from the busy one';
    busy.save();
    old.state.shoots[1].notes = 'from the old one';
    old.save();
    expect(kept().shoots.map((s) => [s.id, s.notes])).toEqual([['a', 'from the busy one'], ['b', 'from the old one'], ['new', 'a whole plan']]);
    busy.save();
    expect(kept().shoots).toHaveLength(3);
  });
  it('what the other window deleted stays deleted', () => {
    const [one, two] = [windowOf(), windowOf()];
    two.state.shoots = two.state.shoots.filter((s) => s.id !== 'a');
    two.save();
    one.save();
    expect(kept().shoots.map((s) => s.id)).toEqual(['b']);
  });
  it('both changed the same words: this window\'s stay', () => {
    const [one, two] = [windowOf(), windowOf()];
    two.state.shoots[0].title = 'theirs';
    two.save();
    one.state.shoots[0].title = 'mine';
    one.save();
    expect(kept().shoots[0].title).toBe('mine');
  });
  it('keeps the same shoot objects and their photos, so work under way carries on', () => {
    const [one, two] = [windowOf(), windowOf()];
    const a = one.state.shoots[0];
    const { state } = one;
    a.projectPhoto = 'data:cover';
    two.state.shoots[0].notes = 'hello';
    two.save();
    expect(one.takeOtherWindow()).toBe(true);
    expect(one.state).toBe(state);
    expect(one.state.shoots[0]).toBe(a);
    expect(a).toMatchObject({ notes: 'hello', projectPhoto: 'data:cover' });
  });
  it('does nothing with nothing new, and takes lists with odd records', () => {
    const one = windowOf();
    expect(one.takeOtherWindow()).toBe(false);
    one.state.projects = undefined;
    localStorage.setItem(KEY, JSON.stringify({ shoots: [shoot('z')], projects: [{ id: 'p' }] }));
    expect(one.takeOtherWindow()).toBe(true);
    expect(one.state.projects).toEqual([{ id: 'p' }]);
    expect(one.state.shoots.map((s) => s.id)).toEqual(['z']);
  });
});

describe('a saved copy that cannot be read (24 Dec)', () => {
  it('is never taken for an empty notebook: this window keeps its shoots, and saves them', () => {
    const one = windowOf();
    const { loadState } = one;
    one.loadState = (raw = localStorage.getItem(KEY)) => {
      one.loadFailed = false;
      try { return loadState(raw); } catch (e) { one.loadFailed = true; return loadState('{}'); }
    };
    localStorage.setItem(KEY, '{"shoots":[{"id":');
    expect([one.takeOtherWindow(), one.showOtherWindow()]).toEqual([false, true]);
    expect(one.renderAll).not.toHaveBeenCalled();
    one.save();
    expect(kept().shoots.map((s) => s.id)).toEqual(['a', 'b']);
  });
});

describe('showOtherWindow', () => {
  const changed = (id = 'a') => {
    const two = windowOf();
    two.state.shoots.find((s) => s.id === id).notes = 'theirs';
    two.save();
  };
  it('takes it in and draws it', async () => {
    const one = windowOf();
    changed();
    one.hydratePhotos.mockResolvedValue(true);
    expect(one.showOtherWindow()).toBe(true);
    expect(one.state.shoots[0].notes).toBe('theirs');
    await vi.waitFor(() => expect(one.renderAll).toHaveBeenCalledTimes(2)); // again once its photos are read
    expect(one.refreshOpenShoot).not.toHaveBeenCalled();
  });
  it('draws nothing with nothing new; photos that cannot be read are left', async () => {
    const one = windowOf();
    expect(one.showOtherWindow()).toBe(true);
    expect(one.renderAll).not.toHaveBeenCalled();
    changed();
    one.hydratePhotos.mockRejectedValue(new Error('no'));
    expect(one.showOtherWindow()).toBe(true);
    await Promise.resolve();
    expect(one.renderAll).toHaveBeenCalledTimes(1);
  });
  it('fills in the open shoot again when it changed, and waits while that page has something unsaved', () => {
    document.body.innerHTML = '<div class="modal-overlay" id="shootModalOverlay"></div>';
    const one = windowOf();
    one.currentShootId = 'a';
    one.shootModalOverlay = document.getElementById('shootModalOverlay');
    one.shootPageFree = () => false;
    changed();
    expect(one.showOtherWindow()).toBe(false);
    expect(one.state.shoots[0].notes).toBe('');
    one.shootPageFree = () => true;
    expect(one.showOtherWindow()).toBe(true);
    expect(one.refreshOpenShoot).toHaveBeenCalledTimes(1);
  });
  it('runs when the browser says another window saved, and when this one comes forward', () => {
    const one = windowOf();
    changed();
    window.dispatchEvent(new StorageEvent('storage', { key: 'something else' }));
    expect(one.state.shoots[0].notes).toBe('');
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(one.state.shoots[0].notes).toBe('theirs');
    changed('b');
    window.dispatchEvent(new Event('focus'));
    expect(one.state.shoots[1].notes).toBe('theirs');
  });
  it('waits for the page to be set up', () => {
    const one = windowOf();
    one.shootModalOverlay = undefined;
    changed();
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(one.renderAll).not.toHaveBeenCalled();
  });
});
