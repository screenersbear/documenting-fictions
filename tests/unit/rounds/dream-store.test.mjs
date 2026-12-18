// rounds/data/dream-store.js: the Dream list kept in Rounds' settings, with
// a copy for Ref in the browser's storage (df-dream), over Rounds' real
// database (fake-indexeddb).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadDFData } from '../shared/_env.mjs';

let S; // rounds/data/dream-store.js
let db; // rounds/data/db.js
beforeEach(async () => {
  await loadDFData();
  db = await import('../../../rounds/data/db.js');
  S = await import('../../../rounds/data/dream-store.js');
  localStorage.clear();
});
afterEach(() => { vi.restoreAllMocks(); });

const ana = { id: 'd1', name: 'Ana Ruiz', kind: 'person', why: 'Light', idea: 'Laundromat', personId: 'p1' };
const copy = () => JSON.parse(localStorage.getItem('df-dream'));

describe('the Dream list', () => {
  it('is empty before anything is saved', async () => {
    await db.setSetting('dream', null);
    expect(await S.getDream()).toEqual([]);
  });
  it('saves it tidy, and leaves a copy for Ref without who they are in Rounds', async () => {
    expect(await S.saveDream([ana, { name: '' }])).toEqual([ana]);
    expect(await S.getDream()).toEqual([ana]);
    expect(copy()).toEqual([{ id: 'd1', name: 'Ana Ruiz', kind: 'person', why: 'Light', idea: 'Laundromat' }]);
    expect(S.DREAM_KEY).toBe('df-dream');
  });
  it('brings the copy up to date when Rounds opens', async () => {
    await db.setSetting('dream', [ana]);
    localStorage.removeItem('df-dream');
    await S.refreshDreamCopy();
    expect(copy()).toHaveLength(1);
  });
  it('carries on when the browser refuses the copy, or the list cannot be read', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    expect(await S.saveDream([ana])).toEqual([ana]);
    vi.restoreAllMocks();
    vi.spyOn(db, 'getSetting').mockRejectedValue(new Error('closed'));
    await expect(S.refreshDreamCopy()).resolves.toBeUndefined();
  });
});
