// The Eye's notebook cut into the lists sync carries (shared/data/sync-*.js),
// and put back together. Shoots, projects, the Reflections entries and the
// frameworks are lists of records by id; the few single values (how titles
// show, the look, the photographer...) are one record each, under settings.
// Photos go in a file of their own (data/photo-sync.js), never in this
// one. Plain data in, plain data out (no page, no saved data), so it's unit
// tested (tests/unit/the-eye/sync-shape.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSyncShape = function addSyncShape(ed) {
  const LISTS = ['shoots', 'projects', 'journalEntries', 'frameworks'];
  const SETTINGS = ['titleDisplayMode', 'presentation', 'defaultCountry', 'dismissedLocationKeys', 'dismissedTeamMemberKeys',
    'dismissedTalentKeys', 'dismissedLightingSetupKeys', 'photographer', 'selectsReminder', 'starterLists',
    'promptsSetAside', 'ideaShoots'];
  const SYNC_STORES = [...LISTS, 'settings'];
  Object.assign(ed, { SYNC_STORES, syncLists, fromSyncLists, syncFresh, syncBusy, syncWhy, syncHoldOff, photosHoldOff });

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

  // Why a pull should wait, or null: 'typing' (a box on screen has the
  // cursor: what's being typed would be written over), 'popup' (a popup is
  // open) or 'shoot' (only a shoot's page is open). A box hidden with its
  // popup doesn't count: WebKit (the Mac app) leaves the cursor in a box
  // after its popup closes, which held The Eye's sync on the Mac for two days
  // (9 Dec). A shoot's page alone doesn't stop a sync either: it reopens by
  // itself when The Eye opens, so the Mac sent nothing while one was left
  // open; only a pull that changes that shoot waits (syncHoldOff).
  function syncWhy(doc) {
    const a = doc.activeElement;
    const box = !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable === true);
    const onScreen = !!a && !(typeof a.closest === 'function' && a.closest('[hidden]'));
    if (box && onScreen) return 'typing';
    const open = [...doc.querySelectorAll('.modal-overlay:not([hidden])')];
    if (!open.length) return null;
    return open.every(el => el.id === 'shootModalOverlay') ? 'shoot' : 'popup';
  }
  function syncBusy(doc) { return syncWhy(doc) !== null; }

  // Whether the box with the cursor is on the open shoot's page itself, with
  // no other popup over it: drawing the tabs again behind it leaves it alone.
  function typingOnPage(doc) {
    const a = doc.activeElement;
    return !!a && typeof a.closest === 'function' && !!a.closest('#shootModalOverlay')
      && [...doc.querySelectorAll('.modal-overlay:not([hidden])')].every(el => el.id === 'shootModalOverlay');
  }

  // Just before a pull is taken in: wait for the next turn if a popup is open
  // or a box has the cursor (one on the shoot's own page holds back only that
  // shoot), or if something was saved here since sync read the notebook. A
  // shoot's page saves its whole shoot over what's kept, so a pull that
  // changes the open shoot must never land under it (7 Dec: the Mac's shot
  // list wiped that way). It's taken in only when pageFree says nothing on
  // the page is unsaved, and the page is then filled in again from it
  // (22 Dec; it used to wait for the page to close).
  // read / now: the notebook's lists then and now; same compares them;
  // data: the lists to take in; shootId: the shoot whose page is open.
  function syncHoldOff(doc, read, now, same, data, shootId, pageFree = false) {
    const why = syncWhy(doc);
    const typing = why === 'typing';
    if (why === 'popup' || (typing && !typingOnPage(doc))) return true;
    if (!read || !same(read, now)) return true;
    if (!typing && why !== 'shoot') return false;
    const find = lists => (lists && Array.isArray(lists.shoots) && lists.shoots.find(s => s && s.id === shootId)) || null;
    if (!shootId) return true;
    if (same(find(read), find(data))) return false;
    return typing || !pageFree || !find(data);
  }

  // Whether photos that came must wait: a popup is open (it may be adding or
  // deleting some), a photo is open full screen (its Delete goes by its place
  // in the row), or a box outside the shoot's page has the cursor.
  function photosHoldOff(doc) {
    const why = syncWhy(doc);
    const viewer = doc.getElementById && doc.getElementById('imageViewerOverlay');
    return why === 'popup' || (!!viewer && !viewer.hidden) || (why === 'typing' && !typingOnPage(doc));
  }
};
