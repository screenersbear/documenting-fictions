// How sync combines this phone's records with rounds.json's (Callback's
// design, its js/merge.js, for Rounds' own stores). Plain functions, no
// storage and no network.
//
// `base` is each record as it was at the last finished sync: the copy both
// sides agreed on. Comparing each side with it tells what changed where:
// - changed on one side only: that side's copy is taken;
// - changed on both, in different fields: both changes are kept, and the
//   result goes out as the newest copy;
// - the same field changed to different values on both, or deleted on one
//   side and changed on the other: the most recent one wins (Starky, 22 Dec:
//   "changes overriden by the most recent ones if they overlap"; it used to
//   ask which to keep, "Changed on two devices").
// Records with no base copy (the first sync, a device joining) fall back to
// the plain rule: the newer copy wins, and a deletion wins over anything
// saved before it. People are never deleted in Rounds (Let go keeps them).

export const STORES = ['people', 'moves', 'messages', 'settings', 'passed', 'tombstones'];
const RECORDS = STORES.filter((s) => s !== 'tombstones');
const STAMPS = new Set(['id', 'createdAt', 'updatedAt']);
// Taken whole, never field by field: a next move is its kind and day
// together, and an answer to a pitch is the answer with how they were before.
const WHOLE = new Set(['next', 'draft', 'pitch']);

// The same data in the same order of keys, so copies can be compared.
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  }
  return v === undefined ? 'null' : JSON.stringify(v);
}
const same = (a, b) => canonical(a) === canonical(b);
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
// Whole data sets compared regardless of record order.
export const dataKey = (data) => canonical(STORES.map((s) => [...(data[s] || [])].sort(byId)));
export function content(r) {
  const { id, createdAt, updatedAt, ...rest } = r;
  return rest;
}
export const sameContent = (a, b) => same(content(a), content(b));
const newer = (a, b) => (a.updatedAt || '') > (b.updatedAt || '');
const isPlain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const after = (t, r) => (t.deletedAt || '') >= (r.updatedAt || '');

export const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
export function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  for (const k of keys.slice(0, -1)) {
    if (!isPlain(o[k])) o[k] = {};
    o = o[k];
  }
  const last = keys[keys.length - 1];
  if (value === undefined) delete o[last];
  else o[last] = value;
}

// Three-way merge of one record's fields. Returns the combined record (this
// phone's value where they clash) and the paths of the fields that clash.
export function mergeFields(b, mine, theirs, prefix = '') {
  const merged = {};
  const clashes = [];
  const keys = new Set([...Object.keys(b || {}), ...Object.keys(mine), ...Object.keys(theirs)]);
  for (const k of keys) {
    if (!prefix && STAMPS.has(k)) continue;
    const [bv, mv, tv] = [b ? b[k] : undefined, mine[k], theirs[k]];
    if (same(mv, tv) || same(tv, bv)) merged[k] = mv;
    else if (same(mv, bv)) merged[k] = tv;
    else if (!WHOLE.has(prefix + k) && isPlain(mv) && isPlain(tv) && (bv === undefined || isPlain(bv))) {
      const sub = mergeFields(bv || {}, mv, tv, `${prefix}${k}.`);
      merged[k] = sub.merged;
      clashes.push(...sub.clashes);
    } else {
      merged[k] = mv;
      clashes.push(prefix + k);
    }
  }
  for (const k of Object.keys(merged)) if (merged[k] === undefined) delete merged[k];
  return { merged, clashes };
}

// One record found on both sides: what to put here, or to delete.
function both(l, r, b, ltomb, rtomb, now) {
  if (same(l, r)) return {};
  if (!b) {
    // No shared starting point: the newer copy wins, unless deleted after it.
    const tomb = rtomb || ltomb;
    if (newer(r, l) && !(tomb && after(tomb, r))) return { put: r };
    return rtomb && after(rtomb, l) && after(rtomb, r) ? { del: true } : {};
  }
  const lc = !sameContent(l, b);
  const rc = !sameContent(r, b);
  if (!rc) return !lc && newer(r, l) ? { put: r } : {};
  if (!lc || sameContent(l, r)) return newer(r, l) || !lc ? { put: r } : {};
  const { merged, clashes } = mergeFields(b, l, r);
  const src = newer(r, l) ? r : l;
  for (const p of clashes) setPath(merged, p, getPath(src, p));
  return { put: { ...merged, id: l.id, createdAt: l.createdAt || r.createdAt, updatedAt: now } };
}

// local, remote: { store: [records] } (tombstones included).
// base: { store: { id: record } } or null.
// Returns what to change here (puts, dels), and whether that's anything.
export function planMerge(local, remote, base, { now = new Date().toISOString() } = {}) {
  const puts = Object.fromEntries(STORES.map((s) => [s, []]));
  const dels = Object.fromEntries(STORES.map((s) => [s, []]));
  const map = (side, s) => new Map((side[s] || []).map((r) => [r.id, r]));
  const lt = map(local, 'tombstones');
  const rt = map(remote, 'tombstones');

  for (const s of RECORDS) {
    const L = map(local, s);
    const R = map(remote, s);
    for (const id of new Set([...L.keys(), ...R.keys()])) {
      const [l, r] = [L.get(id), R.get(id)];
      const b = (base && base[s] && base[s][id]) || null;
      const [ltomb, rtomb] = [lt.get(id), rt.get(id)];
      if (l && r) {
        const out = both(l, r, b, ltomb, rtomb, now);
        if (out.put) puts[s].push(out.put);
        else if (out.del) dels[s].push(id);
      } else if (l) {
        // Here, not in the file: new here (it goes out), or deleted there
        // (it stays only if it was changed here after that).
        if (rtomb && ((b && sameContent(l, b)) || after(rtomb, l))) dels[s].push(id);
      } else if (!ltomb) {
        // Only in the file: new there (unless deleted after it there too).
        if (!(rtomb && after(rtomb, r))) puts[s].push(r);
      } else if (!(b && sameContent(r, b)) && !after(ltomb, r)) {
        puts[s].push(r); // deleted here, then changed there
      }
    }
  }

  // Deletions from the other devices are kept here too. When both have one
  // for the same record, the later deletion is kept.
  for (const t of rt.values()) {
    const mine = lt.get(t.id);
    if (!mine || (t.deletedAt || '') > (mine.deletedAt || '')) puts.tombstones.push(t);
  }
  const changed = STORES.some((s) => puts[s].length || dels[s].length);
  return { puts, dels, changed };
}

// What the file should hold: this phone's data, every store there, in id order.
export function fileData(localAfter) {
  return Object.fromEntries(STORES.map((s) => [s, [...(localAfter[s] || [])].sort(byId)]));
}

// The new "last agreed" copy: what was written (or read).
export function nextBase(written) {
  return Object.fromEntries(RECORDS.map((s) => [s, Object.fromEntries((written[s] || []).map((r) => [r.id, r]))]));
}
