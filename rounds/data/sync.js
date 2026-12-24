// One sync (rounds/NOTES.md; Callback's design).
// rounds.json: read, combined with this phone's records field by field
// (data/merge.js), and written back only when this phone has something new,
// on top of the version read; GitHub refuses a write on an older version, so
// it reads again and tries again, up to 4 times. (Claude's inbox.json, its
// leads and drafted pitches, left on 18 Dec: Rounds leaves that file alone.)
// Changed on two devices, the most recent change wins (Starky, 22 Dec).
// This phone's own values (data/device.js): 'sync' (repository, key, how it
// went) and 'syncBase' (each record as last agreed).
import * as db from './db.js';
import { getMeta, setMeta } from './device.js';
import { readFile as fetchFile, writeFile, SyncError } from './github.js';
import { STORES, dataKey, planMerge, fileData, nextBase } from './merge.js';
import { FILE, fileText, readFile } from './sync-file.js';
import { nowISO } from '../components/util.js';

const TRIES = 4;
const empty = () => Object.fromEntries(STORES.map((s) => [s, []]));

export async function syncConfig() {
  const cfg = await getMeta('sync');
  return cfg && cfg.repo && cfg.token ? cfg : null;
}

// rounds.json. A phone joining (or moving to another repository) starts afresh.
async function syncData(cfg) {
  const oldBase = cfg.joined ? await getMeta('syncBase') : null;
  let changedHere = false;
  for (let tries = 0; tries < TRIES; tries++) {
    const remote = await fetchFile(cfg, FILE);
    const read = remote.text == null ? null : readFile(remote.text, cfg.repo);
    const theirs = read ? read.data : empty();
    if (read) {
      const plan = planMerge(await db.exportData(), theirs, oldBase, { now: nowISO() });
      if (await db.applySync(plan.puts, plan.dels)) changedHere = true;
    }
    const out = fileData(await db.exportData());
    const done = (read && dataKey(out) === dataKey(theirs)) || !!(await writeFile(cfg, FILE, fileText(out, { device: cfg.device, now: nowISO() }), remote.sha));
    if (done) return { changedHere, base: nextBase(out) };
  }
  throw new SyncError('Another device kept syncing at the same moment. Rounds tries again shortly.', 'busy');
}

// Whether sync is still on as it was when a turn began. afresh: a restore's
// mark (shared/data/sync-afresh.js).
async function stillOn(cfg) {
  const now = await syncConfig();
  return !!now && now.repo === cfg.repo && now.token === cfg.token && now.afresh === cfg.afresh;
}

// One sync. Pass cfg to try a new repository or key before keeping it.
// Returns { changedHere } (the other side's changes came in).
export async function syncNow(newCfg = null) {
  const cfg = newCfg || (await syncConfig());
  if (!cfg) return { off: true };
  let data;
  try {
    data = await syncData(cfg);
  } catch (err) {
    const e = err instanceof SyncError ? err : new SyncError(err && err.message ? err.message : 'Sync stopped partway. Rounds tries again shortly.', 'server');
    if (!newCfg && await stillOn(cfg)) await setMeta('sync', { ...cfg, lastError: e.message, lastErrorKind: e.kind, lastErrorAt: nowISO() });
    throw e;
  }
  // Turned off, given another key, or a backup restored meanwhile: this turn keeps nothing.
  if (!newCfg && !(await stillOn(cfg))) return { off: true };
  await setMeta('syncBase', data.base);
  await setMeta('sync', { ...cfg, joined: true, lastSyncAt: nowISO(), lastError: null, lastErrorKind: null });
  return { changedHere: data.changedHere };
}

// (leads and inboxHandled: from Claude's leads, which left on 18 Dec;
// syncConflicts: from when Rounds asked which copy to keep, until 22 Dec.)
export async function turnOff() {
  for (const k of ['sync', 'syncBase', 'syncConflicts', 'leads', 'inboxHandled']) await setMeta(k, null);
}
