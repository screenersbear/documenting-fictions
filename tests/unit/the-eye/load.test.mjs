// the-eye/data/load.js: a saved notebook that can't be read opens empty, is
// kept, and is never taken for an empty one by sync (24 Dec).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const KEY = 'dailies_state_v1';
delete window.EyeParts;
await import('../../../the-eye/data/load.js');
const empty = { shoots: [], projects: [], journalEntries: [] };

function eye() {
  const same = (x) => x;
  const ed = {
    STORAGE_KEY: KEY, RETIRED_VISUAL_LANGUAGE_TAGS: [], VISUAL_LANGUAGE_TAGS: [],
    defaultState: () => ({ ...empty }), seedFrameworks: () => [], migrateFrameworks: same, migrateShoot: same, migrateIdeaPhaseStatus: same,
    normalizeShootStatuses: same, removeFramework: same, renameFrameworkTag: same, removeFrameworkTags: same, normalizeProjects: (p) => p || [],
    migrateJournalEntry: same, normalizePresentation: same, normalizePhotographer: same, normalizeStarterLists: same,
    showNoticeToast: vi.fn(),
  };
  window.EyeParts.addLoad(ed);
  return ed;
}
beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe('openState', () => {
  it('a good notebook opens as it was, with nothing said', () => {
    localStorage.setItem(KEY, JSON.stringify({ shoots: [{ id: 'a' }] }));
    const ed = eye();
    expect(ed.openState().shoots).toEqual([{ id: 'a' }]);
    vi.runAllTimers();
    expect([ed.notebookLost, ed.loadFailed, ed.showNoticeToast.mock.calls.length]).toEqual([false, false, 0]);
  });
  it('a new device has none: empty, and nothing said', () => {
    const ed = eye();
    expect(ed.openState()).toEqual(empty);
    vi.runAllTimers();
    expect([ed.notebookLost, ed.loadFailed, ed.showNoticeToast.mock.calls.length]).toEqual([true, false, 0]);
  });
  it.each(['{"shoots":[{"id":', 'null', '{"shoots":{"not":"a list"}}'])('one that cannot be read is kept, and said: %s', (raw) => {
    localStorage.setItem(KEY, raw);
    const ed = eye();
    expect(ed.openState()).toEqual(empty);
    expect([ed.notebookLost, ed.loadFailed]).toEqual([true, true]);
    expect(localStorage.getItem(`${KEY}_unread`)).toBe(raw);
    vi.runAllTimers();
    expect(ed.showNoticeToast.mock.calls[0][0]).toMatch(/couldn't read what was saved here.*That copy is kept/);
  });
  it('a later good read clears it', () => {
    const ed = eye();
    ed.loadState('{');
    expect(ed.loadFailed).toBe(true);
    ed.loadState('{"shoots":[]}');
    expect(ed.loadFailed).toBe(false);
  });
});
