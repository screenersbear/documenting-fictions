// After a restore, sync starts afresh for the notebooks put back. Sync keeps
// a copy of what both sides last agreed on (sync-key.js, base-<app>), and
// takes a record that's in it but no longer here as deleted. An older backup
// doesn't have what was made since, so the next sync deleted that from every
// device (Dec 24). With the agreed copy gone the device joins again:
// everything on either side stays, and where both have the same thing the
// synced one stays. A turn already under way sees the new mark and keeps
// nothing (sync-run.js; Rounds' own, rounds/data/sync.js).
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const parts = window.DFDataParts;
  const { ask, open, finish, dbNames } = parts;
  // Which synced files each database's records go out in.
  const APPS = {
    'ref-notebook': ['ref', 'ref-library'],
    'contact-sheet': ['contact-sheet'],
    'starky-moodboards': ['the-eye', 'the-eye-photos'], // and The Eye's shoots, restored with its photos
    'df-links': ['links'],
  };

  // Changes some of a device's own rows ({ key, value }) in `name`, when this
  // device has that database: one that never synced has nothing to forget.
  async function change(name, how) {
    const have = await dbNames();
    if (have && !have.has(name)) return;
    const db = await open(name, 1, (made) => { made.createObjectStore('meta', { keyPath: 'key' }); });
    try {
      if (!db.objectStoreNames.contains('meta')) return;
      const tx = db.transaction('meta', 'readwrite');
      const done = finish(tx);
      await how(tx.objectStore('meta'));
      await done;
    } finally {
      db.close();
    }
  }

  // The Eye's note of which rows of photos were written since they were last
  // sent (the-eye/data/photo-sync.js): all of them, after a restore.
  const PHOTO_NOTES = 'the-eye-sync-photos-dirty';

  // databases: the names of the ones being put back. Called before the
  // restore writes anything and again once it's all in.
  async function startAfresh(databases) {
    const apps = databases.flatMap((n) => APPS[n] || []);
    const mark = `${Date.now()}-${Math.random()}`;
    if (databases.includes('starky-moodboards')) {
      try { localStorage.setItem(PHOTO_NOTES, JSON.stringify({ all: mark, keys: {} })); } catch (e) { console.error(e); }
    }
    if (apps.length) {
      await change('df-sync', async (meta) => {
        for (const app of apps) {
          meta.put({ key: `base-${app}`, value: null });
          meta.put({ key: `edits-${app}`, value: null });
          meta.put({ key: `afresh-${app}`, value: mark });
        }
      });
    }
    if (databases.includes('rounds')) {
      await change('rounds-device', async (meta) => {
        const row = await ask(meta.get('sync'));
        if (!row || !row.value) return;
        meta.put({ key: 'sync', value: { ...row.value, joined: false, afresh: mark } });
        meta.put({ key: 'syncBase', value: null });
      });
    }
  }

  Object.assign(parts, { startAfresh });
})();
