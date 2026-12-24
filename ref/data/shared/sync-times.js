// Sync between devices, part 2 of 6: when each thing was changed, so the
// newest change wins when two devices changed the same one (Starky, 22 Dec:
// "changes overriden by the most recent ones if they overlap"). Before, the
// device that synced last won, even with an older change (a phone that had
// been offline since the morning, say).
// - This device's changes since both sides last agreed are its "edits":
//   { store: { id: { field: { at, v } } } }, v the value as text. A value is
//   dated when sync first sees it, seconds after it's saved, connection or
//   not; or by its record's own updatedAt, where the record keeps one.
// - The synced file carries the times beside the data, as `edited`:
//   { store: { id: { field: at } } }, so the next device can compare. They're
//   dropped after 90 days. A file without them (an older copy of the app, or
//   one put in by hand) counts as changed when the file was last written.
// Plain functions, no storage and no network
// (tests/unit/shared/sync-times.test.mjs).
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const S = (window.DFSyncParts = window.DFSyncParts || {});
  const KEEP_DAYS = 90;
  const DAY = 24 * 60 * 60 * 1000;

  // A time as it's compared: '' for anything that isn't one.
  const timeOf = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : '');
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const get = (o, ...path) => path.reduce((x, k) => (has(x, k) ? x[k] : undefined), o);
  function put(o, value, ...path) {
    const last = path.pop();
    const at = path.reduce((x, k) => { if (!has(x, k)) x[k] = {}; return x[k]; }, o);
    at[last] = value;
  }

  // This device's edits, brought up to date. data: the notebook's lists now;
  // base: the copy last agreed on (null: never synced, so no edits); edits:
  // as they were; from(store, id, field, text): the time of a value that came
  // from the other side, so taking it in isn't dated as a change made here.
  function noteEdits(stores, data, base, edits, now, from = () => '') {
    const out = {};
    if (!base) return out;
    for (const store of stores) {
      const list = data && Array.isArray(data[store]) ? data[store] : [];
      for (const r of list) {
        if (!r || typeof r !== 'object' || r.id == null) continue;
        const id = String(r.id);
        const b = get(base, store, id) || {};
        if (S.same(r, b)) continue;
        for (const k of new Set([...Object.keys(b), ...Object.keys(r)])) {
          const v = S.canonical(r[k]);
          if (v === S.canonical(b[k])) continue;
          const known = get(edits, store, id, k);
          if (known && known.v === v) { put(out, known, store, id, k); continue; }
          const own = timeOf(r.updatedAt) > timeOf(b.updatedAt) && timeOf(r.updatedAt) <= now ? timeOf(r.updatedAt) : '';
          put(out, { at: from(store, id, k, v) || own || now, v }, store, id, k);
        }
      }
    }
    return out;
  }

  // When the other side changed a field: the file's own time for it, or when
  // the file was last written.
  const theirTime = (file, store, id, k) => timeOf(get(file && file.edited, store, id, k)) || timeOf(file && file.savedAt);

  // Whether the other side's change to a field is the newer one.
  function laterThere(edits, file) {
    return (store, id, k) => {
      const mine = get(edits, store, id, k);
      return theirTime(file, store, id, k) > timeOf(mine && mine.at);
    };
  }

  // The time of a value that is just as the other side's file has it.
  function fromFile(file) {
    const at = new Map();
    return (store, id, k, v) => {
      if (!at.has(store)) at.set(store, new Map((get(file, 'data', store) || []).filter((r) => r && r.id != null).map((r) => [String(r.id), r])));
      const r = at.get(store).get(id);
      return r && S.canonical(r[k]) === v ? theirTime(file, store, id, k) : '';
    };
  }

  // The times to write with `data`: the file's own, with this device's edits
  // that are in it over them; none for a record that's gone, or past 90 days.
  function editedTimes(stores, data, edits, file, now) {
    const out = {};
    const since = new Date(Date.parse(now) - KEEP_DAYS * DAY).toISOString();
    for (const store of stores) {
      for (const r of Array.isArray(data[store]) ? data[store] : []) {
        const id = String(r.id);
        const times = { ...get(file && file.edited, store, id) };
        for (const [k, e] of Object.entries(get(edits, store, id) || {})) if (S.canonical(r[k]) === e.v) times[k] = e.at;
        for (const [k, t] of Object.entries(times)) if (timeOf(t) > since) put(out, timeOf(t), store, id, k);
      }
    }
    return out;
  }

  Object.assign(S, { timeOf, noteEdits, laterThere, fromFile, editedTimes });
})();
