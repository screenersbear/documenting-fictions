// Sync between devices, part 1 of 6: putting two copies together. Plain
// functions, no storage and no network, so it's unit tested
// (tests/unit/shared/sync-merge.test.mjs).
//
// A notebook's data is cut into lists of records, each with an id:
// { shoots: [{ id, ... }], settings: [{ id: 'defaultCountry', value }] }.
// `base` is each record as both sides last agreed ({ shoots: { id: record } }).
// Comparing each side with it tells what changed where:
// - changed on one side only: that side's copy is taken;
// - changed on both, in different fields: both changes are kept;
// - the same field changed on both: the one changed last wins (Starky,
//   22 Dec: "changes overriden by the most recent ones if they overlap"),
//   going by when each was changed (sync-times.js), and it's counted. With
//   no times to go by, this device's. A device joining (no base yet) takes
//   the other side's, since the synced copy is the one already in use;
// - gone on one side and unchanged on the other: it goes;
// - gone on one side and changed on the other: the changed copy stays, so
//   no words are lost.
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const S = (window.DFSyncParts = window.DFSyncParts || {});

  // The same data in the same order of keys, so copies can be compared.
  function canonical(v) {
    if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
    if (v && typeof v === 'object') {
      return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
    }
    return v === undefined ? 'null' : JSON.stringify(v);
  }
  const same = (a, b) => canonical(a) === canonical(b);
  const hasId = (r) => !!r && typeof r === 'object' && (typeof r.id === 'string' || typeof r.id === 'number');
  const byId = (list) => new Map((Array.isArray(list) ? list : []).filter(hasId).map((r) => [String(r.id), r]));

  // One record changed on both sides: field by field against the base. A
  // clash keeps this side's value, or the other side's when joining or when
  // later(field) says theirs was changed after. join(field, base, mine,
  // theirs) may put the two together instead (undefined: it can't); while
  // joining only with joinFirst.
  function mergeRecord(b, mine, theirs, joining = false, { later, join, joinFirst } = {}) {
    const record = {};
    let clash = false;
    for (const k of new Set([...Object.keys(b || {}), ...Object.keys(mine), ...Object.keys(theirs)])) {
      const [bv, mv, tv] = [b ? b[k] : undefined, mine[k], theirs[k]];
      let v = mv;
      if (!same(mv, tv) && !same(tv, bv)) {
        if (same(mv, bv)) v = tv;
        else {
          clash = true;
          const both = join && (!joining || joinFirst) ? join(k, bv, mv, tv) : undefined;
          if (both !== undefined) v = both;
          else if (joining || (later && later(k))) v = tv;
        }
      }
      if (v !== undefined) record[k] = v;
    }
    return { record, clash };
  }

  // One record's fate. b: the base copy or undefined; mine / theirs: the
  // copies or undefined. { keep: record | null, clash }.
  function mergeOne(b, mine, theirs, joining = false, how = {}) {
    if (mine && theirs) {
      if (same(mine, theirs)) return { keep: mine, clash: false };
      const m = mergeRecord(b, mine, theirs, joining, how);
      return { keep: m.record, clash: m.clash };
    }
    const only = mine || theirs;
    // New on one side, or gone on the other after it changed here: kept.
    return { keep: !b || !same(only, b) ? only : null, clash: false };
  }

  // One list. Mine's order first, then what's new from the other side in its
  // order. later(id, field) and join(id, field, ...): see mergeRecord.
  // { list, clashes }.
  function mergeList(mineList, theirsList, baseMap, joining = false, { later, join, joinFirst } = {}) {
    const mine = byId(mineList);
    const theirs = byId(theirsList);
    const base = baseMap && typeof baseMap === 'object' ? baseMap : {};
    const list = [];
    let clashes = 0;
    for (const id of new Set([...mine.keys(), ...theirs.keys()])) {
      const r = mergeOne(base[id], mine.get(id), theirs.get(id), joining, {
        later: later && ((k) => later(id, k)),
        join: join && ((k, ...sides) => join(id, k, ...sides)),
        joinFirst,
      });
      if (r.clash) clashes += 1;
      if (r.keep) list.push(r.keep);
    }
    return { list, clashes };
  }

  // A notebook's lists as the base keeps them: { store: { id: record } }.
  function baseOf(data) {
    const out = {};
    for (const store of Object.keys(data)) out[store] = Object.fromEntries(byId(data[store]));
    return out;
  }

  // Both copies put together. stores: the names of the lists. theirs is null
  // when the other side has nothing yet; base is null when this device never
  // synced (it's joining). Gives the data both will keep, whether
  // it differs from this device's (changedHere) or from the other side's
  // (changedThere), the clashes, and the next base. later(store, id, field)
  // says whether the other side changed it last; join(store, id, field, base,
  // mine, theirs) may put a clash together.
  function planSync(stores, mine, theirs, base, { later, join, joinFirst } = {}) {
    const data = {};
    let clashes = 0;
    for (const s of stores) {
      const r = mergeList((mine || {})[s], (theirs || {})[s], (base || {})[s], !base, {
        later: later && ((id, k) => later(s, id, k)),
        join: join && ((id, k, ...sides) => join(s, id, k, ...sides)),
        joinFirst,
      });
      data[s] = r.list;
      clashes += r.clashes;
    }
    // Each list in id order, so the same records in another order count as
    // the same (Starky, 12 Dec: the phone and the Mac, both open, rewrote
    // layouts.json back and forth every few seconds over the order alone).
    const inOrder = (list) => (Array.isArray(list) && list.every(hasId) ? [...list].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1)) : list || []);
    const pick = (d) => stores.map((s) => inOrder((d || {})[s]));
    return {
      data,
      changedHere: !same(pick(mine), pick(data)),
      changedThere: !theirs || !same(pick(theirs), pick(data)),
      clashes,
      base: baseOf(data),
    };
  }

  Object.assign(S, { canonical, same, mergeRecord, mergeOne, mergeList, baseOf, planSync });
})();
