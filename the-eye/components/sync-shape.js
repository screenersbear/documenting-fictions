// The Eye's notebook cut into the lists sync carries (shared/data/sync-*.js),
// and put back together. Shoots, projects, the Reflections entries and the
// frameworks are lists of records by id; the few single values (how titles
// show, the look, the photographer...) are one record each, under settings.
// Photos never go (they stay on each device, as in a backup's words-only
// part). Plain data in, plain data out (no page, no saved data), so it's unit
// tested (tests/unit/the-eye/sync-shape.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSyncShape = function addSyncShape(ed) {
  const LISTS = ['shoots', 'projects', 'journalEntries', 'frameworks'];
  const SETTINGS = ['titleDisplayMode', 'presentation', 'defaultCountry', 'dismissedLocationKeys', 'dismissedTeamMemberKeys',
    'dismissedTalentKeys', 'dismissedLightingSetupKeys', 'photographer', 'selectsReminder'];
  const SYNC_STORES = [...LISTS, 'settings'];
  Object.assign(ed, { SYNC_STORES, syncLists, fromSyncLists, syncFresh, syncBusy });

  // The same names the saved copy leaves out (load.js, stripPhotos).
  const noPhotos = (key, value) => (key === 'projectPhoto' || key === 'photo' ? undefined : value);

  // The notebook (as saved, or as held) in lists: { shoots: [...], ..., settings: [{ id, value }] }.
  function syncLists(state) {
    const plain = JSON.parse(JSON.stringify(state || {}, noPhotos));
    const out = {};
    for (const k of LISTS) out[k] = Array.isArray(plain[k]) ? plain[k] : [];
    out.settings = SETTINGS.filter(k => plain[k] !== undefined).map(k => ({ id: k, value: plain[k] }));
    return out;
  }

  // The notebook as saved, from the lists both sides agreed on, over what was
  // saved here (anything sync doesn't carry stays as it was).
  function fromSyncLists(saved, data) {
    const out = { ...(saved || {}) };
    for (const k of LISTS) out[k] = Array.isArray(data[k]) ? data[k] : [];
    const settings = new Map((Array.isArray(data.settings) ? data.settings : []).map(r => [r.id, r.value]));
    for (const k of SETTINGS) {
      if (settings.has(k)) out[k] = settings.get(k);
      else delete out[k];
    }
    return out;
  }

  // Nothing of his in it yet (no shoot, project or Reflections entry; only
  // what a new notebook starts with): a new device joining takes the synced
  // copy whole.
  function syncFresh(state) {
    const s = state || {};
    return !['shoots', 'projects', 'journalEntries'].some(k => Array.isArray(s[k]) && s[k].length > 0);
  }

  // Not now: a popup is open or a box has the cursor (what's being typed
  // would be written over), so sync waits for the next turn.
  function syncBusy(doc) {
    const a = doc.activeElement;
    const typing = !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable === true);
    return typing || !!doc.querySelector('.modal-overlay:not([hidden])');
  }
};
