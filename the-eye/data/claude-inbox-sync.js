// Notes from Claude, through the sync repository (components/claude-inbox.js
// says what's in the file): read at each sync turn while the switch in
// Options is on, the lines waiting kept for the Today card, and the ones
// handled here (added or skipped) taken off the file at the next turn. Off
// by default; with it off, or no sync key, nothing is read at all.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addClaudeInboxSync = function addClaudeInboxSync(ed) {
  Object.assign(ed, { claudeInboxOn, setClaudeInboxOn, claudeInboxTurn, claudeInboxDone, claudeInboxFile });
  const ON = 'the-eye-claude-inbox'; // 'on' once turned on in Options
  const HANDLED = 'the-eye-claude-inbox-handled'; // ids handled here, not off the file yet
  const P = () => window.DFSyncParts;
  ed.claudeInboxWaiting = [];

  function claudeInboxOn() {
    try { return localStorage.getItem(ON) === 'on'; } catch (e) { return false; }
  }
  function setClaudeInboxOn(on) {
    try { if (on) localStorage.setItem(ON, 'on'); else localStorage.removeItem(ON); } catch (e) { /* storage unavailable */ }
    if (!on) setWaiting([]);
    if (on && ed.tellSync) ed.tellSync();
  }

  function handled() {
    try { const v = JSON.parse(localStorage.getItem(HANDLED)); return Array.isArray(v) ? v.map(String) : []; } catch (e) { return []; }
  }
  function setHandled(ids) {
    try { if (ids.length) localStorage.setItem(HANDLED, JSON.stringify(ids)); else localStorage.removeItem(HANDLED); } catch (e) { /* tried again */ }
  }

  // A new set of lines: Overview's Today card drawn again when it changed.
  function setWaiting(list) {
    const was = ed.claudeInboxWaiting.map(w => `${w.entry.id}|${w.shoot ? w.shoot.id : ''}`).join(',');
    ed.claudeInboxWaiting = list;
    if (list.map(w => `${w.entry.id}|${w.shoot ? w.shoot.id : ''}`).join(',') !== was && ed.renderAll) ed.renderAll();
  }

  // One look at the file (a file that hasn't changed costs nothing), run by
  // data/sync.js after the words.
  async function claudeInboxTurn() {
    if (!claudeInboxOn() || !window.DFSync) return;
    const cfg = await window.DFSync.syncKey();
    if (!cfg) return;
    const remote = await P().readFile(cfg, ed.CLAUDE_INBOX_FILE);
    const entries = ed.parseClaudeInbox(remote.text);
    if (entries === null) return; // not a list: left alone
    const done = handled();
    const plan = ed.planClaudeInbox(entries, ed.state.shoots, done);
    if (plan.drop.length && remote.sha) {
      const written = await P().writeFile(cfg, ed.CLAUDE_INBOX_FILE, ed.claudeInboxText(entries, plan.drop), remote.sha);
      if (written) setHandled(done.filter(id => !plan.drop.includes(id)));
    } else if (!remote.sha) setHandled([]);
    setWaiting(plan.waiting);
  }

  // Lines added or skipped here: off the list now, off the file next turn.
  function claudeInboxDone(ids) {
    const off = ids.map(String);
    setHandled([...new Set([...handled(), ...off])]);
    setWaiting(ed.claudeInboxWaiting.filter(w => !off.includes(String(w.entry.id))));
    if (ed.tellSync) ed.tellSync();
  }

  // A file Claude put in the repository for a board, as a File (null while
  // it isn't there).
  async function claudeInboxFile(path) {
    const cfg = await window.DFSync.syncKey();
    const bytes = cfg ? await P().getBytes(cfg, path) : null;
    if (!bytes) return null;
    const name = path.split('/').pop() || 'board';
    const type = /\.pdf$/i.test(name) ? 'application/pdf' : /\.png$/i.test(name) ? 'image/png' : 'image/jpeg';
    return new File([bytes], name, { type });
  }
};
