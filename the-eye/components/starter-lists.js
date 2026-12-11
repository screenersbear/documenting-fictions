// Starter lists (the guided layer, plan of 5 Dec): a shot list to start from,
// by kind of shoot. While a shoot's shot list is empty, START FROM THE <KIND>
// LIST fills it: the list's shots (its must-haves starred) and its "before
// the day" lines at the end of Shooting notes. Not a task list: nothing is
// checked off for you. The lists are the drafts in starter-drafts.js, changed
// or deleted in Options (kept as state.starterLists: { kind: { shots, before }
// or { deleted: true } }); a deleted list stays deleted. Plain data in, plain
// data out, so it's unit tested (tests/unit/the-eye/starter-lists.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addStarterLists = function addStarterLists(ed) {
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const own = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
  const drafts = () => ed.STARTER_DRAFTS || {};
  const aliases = () => ed.STARTER_ALIASES || {};
  const MAX_SHOTS = 60;
  const MAX_LINES = 30;

  // A shot as written ('* ' in front of a must-have) to a shot list's item.
  function shotOf(line) {
    const t = text(line);
    const starred = /^\*/.test(t);
    const words = text(t.replace(/^\*+/, ''));
    if (!words) return null;
    return starred ? { text: words, starred: true } : { text: words };
  }
  const lines = (list, max) => (Array.isArray(list) ? list.map(text).filter(Boolean).slice(0, max) : []);
  const shotsOf = list => (Array.isArray(list) ? list : [])
    .map(s => (typeof s === 'string' ? shotOf(s) : (s && text(s.text) ? (s.starred === true ? { text: text(s.text), starred: true } : { text: text(s.text) }) : null)))
    .filter(Boolean).slice(0, MAX_SHOTS);

  // What was saved, cleaned: only kinds by name, each a list with at least
  // one shot or deleted.
  function normalizeStarterLists(raw) {
    const out = {};
    for (const [kind, v] of Object.entries(raw || {})) {
      if (!/^[a-z_]{1,40}$/.test(kind) || !v) continue;
      if (v.deleted === true) { out[kind] = { deleted: true }; continue; }
      const shots = shotsOf(v.shots);
      if (shots.length) out[kind] = { shots, before: lines(v.before, MAX_LINES) };
    }
    return out;
  }

  // The list a kind of shoot starts from: its own, saved or a draft; else
  // the one it's close to; '' for none.
  function starterKindFor(category, saved) {
    const k = text(category);
    if (own(saved, k) || own(drafts(), k)) return k;
    return own(aliases(), k) ? aliases()[k] : '';
  }

  // A kind's list as it is now: { kind, shots, before, changed }, or null
  // when there's none or it was deleted.
  function starterList(kind, saved) {
    const s = own(saved, kind) ? saved[kind] : null;
    if (s && s.deleted) return null;
    if (s) return { kind, shots: shotsOf(s.shots), before: lines(s.before, MAX_LINES), changed: true };
    if (!own(drafts(), kind)) return null;
    const d = drafts()[kind];
    return { kind, shots: shotsOf(d.shots), before: lines(d.before, MAX_LINES), changed: false };
  }

  // Every list for Options: the drafts' kinds in their order, then any other
  // saved; each { kind, list (or null), deleted }.
  function starterLists(saved) {
    const kinds = [...Object.keys(drafts())];
    for (const k of Object.keys(saved || {})) if (!kinds.includes(k)) kinds.push(k);
    return kinds.map(kind => {
      const list = starterList(kind, saved);
      return { kind, list, deleted: !list };
    }).filter(x => x.list || own(drafts(), x.kind));
  }

  // Only a shot list with nothing written on it yet starts from a list.
  const canStartFromList = shotList => !(Array.isArray(shotList) && shotList.some(s => s && text(s.text)));

  // A shoot's shot list and Shooting notes, started from a list: its shots
  // (nothing checked), and its "before the day" lines under the notes.
  function startFromList(notes, list) {
    const shotList = list.shots.map(s => ({ ...s, checked: false }));
    const had = text(notes);
    if (!list.before.length) return { shotList, notes: had };
    const before = ['Before the day', ...list.before.map(l => `- ${l}`)].join('\n');
    return { shotList, notes: had ? `${had}\n\n${before}` : before };
  }

  // A list as words to edit (a shot a line, '* ' for a must-have), and back.
  function starterWords(list) {
    return {
      shots: list.shots.map(s => `${s.starred ? '* ' : ''}${s.text}`).join('\n'),
      before: list.before.join('\n'),
    };
  }
  function starterFromWords(shots, before) {
    return { shots: shotsOf(String(shots || '').split('\n')), before: lines(String(before || '').split('\n'), MAX_LINES) };
  }

  // Changes to what's saved, each a new copy. A list kept with no shots is deleted.
  function keepStarterList(saved, kind, list) {
    const shots = shotsOf(list && list.shots);
    if (!shots.length) return deleteStarterList(saved, kind);
    return { ...normalizeStarterLists(saved), [kind]: { shots, before: lines(list.before, MAX_LINES) } };
  }
  const deleteStarterList = (saved, kind) => ({ ...normalizeStarterLists(saved), [kind]: { deleted: true } });
  // Back to the draft (or gone, for a kind with no draft).
  function resetStarterList(saved, kind) {
    const out = normalizeStarterLists(saved);
    delete out[kind];
    return out;
  }

  Object.assign(ed, { normalizeStarterLists, starterKindFor, starterList, starterLists, canStartFromList, startFromList, starterWords, starterFromWords, keepStarterList, deleteStarterList, resetStarterList });
};
