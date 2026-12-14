// Notes from Claude (Moebius's ask, Starky's OK, 7 Dec): the-eye/inbox.json
// in the private sync repository, the same arrangement Rounds has. Claude
// adds entries; The Eye reads them at a sync, shows each as a line to add or
// skip, and takes the handled ones off the file. The Eye's own file is never
// touched by Claude. A JSON list of
//   { id, added, from, shoot: { id } or { title, date }, type, ... }
// with, by type:
//   shots:    shots: ["Wide by the window", "* A must-have"]  (on the shot list)
//   notes:    text: "..."                     (added to the shooting notes)
//   talent:   name: "Jo Ellen", instagram: "joellen"   (added to the talent)
//   board:    files: ["the-eye/inbox/board.pdf"] (photos or PDFs in the sync
//             repository, onto the mood board) and/or link: "https://..."
//             (into References)
//   deadline: date: "2026-12-14"
// Only words and lists here (no page, no network), so it's unit tested
// (tests/unit/the-eye/claude-inbox.test.mjs). data/claude-inbox-sync.js reads
// and writes the file; pages/overview/claude-inbox-sheet.js shows the lines.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addClaudeInbox = function addClaudeInbox(ed) {
  const CLAUDE_INBOX_FILE = 'the-eye/inbox.json';
  const TYPES = ['shots', 'notes', 'talent', 'board', 'deadline'];
  Object.assign(ed, { CLAUDE_INBOX_FILE, parseClaudeInbox, claudeInboxText, claudeInboxEntryOk, claudeInboxShoot, planClaudeInbox, claudeInboxWords, applyClaudeInboxEntry });

  const words = v => (typeof v === 'string' ? v.trim() : '');
  const same = (a, b) => words(a).toLowerCase() === words(b).toLowerCase();
  // A real day written YYYY-MM-DD (not 2026-02-30, not "tomorrow").
  const isDay = (v) => {
    const t = Date.parse(`${words(v)}T00:00:00Z`);
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === words(v);
  };
  const shotsOf = e => (Array.isArray(e.shots) ? e.shots.map(words).filter(Boolean) : []);
  const filesOf = e => (Array.isArray(e.files) ? e.files.map(words).filter(Boolean) : []);
  const linkOf = e => (/^https?:\/\/\S+$/i.test(words(e.link)) ? words(e.link) : '');
  const handleOf = v => words(v).replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*/, '');

  // The entries in the file's text, or null when it isn't a list (the file
  // is then left alone). An empty file counts as none.
  function parseClaudeInbox(text) {
    if (!String(text == null ? '' : text).trim()) return [];
    try {
      const v = JSON.parse(text);
      return Array.isArray(v) ? v.filter(e => e && e.id != null && e.id !== '') : null;
    } catch (err) {
      return null;
    }
  }

  // The file as written back, without the entries handled.
  function claudeInboxText(entries, handled) {
    const off = new Set((handled || []).map(String));
    return `${JSON.stringify(entries.filter(e => !off.has(String(e.id))), null, 2)}\n`;
  }

  // Whether an entry says something The Eye can do.
  function claudeInboxEntryOk(e) {
    if (!e || !TYPES.includes(e.type) || !e.shoot) return false;
    if (!words(e.shoot.id) && !(words(e.shoot.title) && isDay(e.shoot.date))) return false;
    if (e.type === 'shots') return shotsOf(e).length > 0;
    if (e.type === 'notes') return Boolean(words(e.text));
    if (e.type === 'talent') return Boolean(words(e.name));
    if (e.type === 'board') return filesOf(e).length > 0 || Boolean(linkOf(e));
    return isDay(e.date);
  }

  // The shoot an entry is for: by its id, or else by its title (or a
  // talent's name) and its day. null when none fits, or more than one does.
  function claudeInboxShoot(e, shoots) {
    const list = Array.isArray(shoots) ? shoots : [];
    const want = e && e.shoot ? e.shoot : {};
    if (words(want.id)) return list.find(s => s.id === words(want.id)) || null;
    const fits = list.filter(s => s.date === words(want.date)
      && (same(s.title, want.title) || (s.talents || []).some(t => same(t.name, want.title))));
    return fits.length === 1 ? fits[0] : null;
  }

  // What a sync does with the file: ids to take off (handled here, or not
  // something The Eye can do) and the lines waiting, each with its shoot
  // (null while no shoot fits: kept, as the shoot may come in a later sync).
  function planClaudeInbox(entries, shoots, handled) {
    const done = new Set((handled || []).map(String));
    const drop = [];
    const waiting = [];
    const seen = new Set();
    (entries || []).forEach((e) => {
      const id = String(e.id);
      // The same id twice: the first one stands for both.
      if (seen.has(id)) return;
      seen.add(id);
      if (done.has(id) || !claudeInboxEntryOk(e)) { drop.push(id); return; }
      waiting.push({ entry: e, shoot: claudeInboxShoot(e, shoots) });
    });
    return { drop, waiting };
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
  // The line for an entry, in plain words.
  function claudeInboxWords(e) {
    if (e.type === 'shots') {
      const shots = shotsOf(e).map(s => s.replace(/^\*\s*/, ''));
      return `Add ${plural(shots.length, 'shot', 'shots')}: ${clip(shots.join(', '), 120)}`;
    }
    if (e.type === 'notes') return `Add to the shooting notes: ${clip(words(e.text).replace(/\s+/g, ' '), 120)}`;
    if (e.type === 'talent') return `Add ${words(e.name)} to the talent${handleOf(e.instagram) ? ` (@${handleOf(e.instagram)})` : ''}`;
    if (e.type === 'board') {
      const n = filesOf(e).length;
      const parts = [n ? `Add ${plural(n, 'file', 'files')} to the mood board` : '', linkOf(e) ? `${n ? 'and a' : 'Add a'} link to References` : ''];
      return parts.filter(Boolean).join(' ');
    }
    return `Set the deadline to ${words(e.date)}`;
  }

  // An entry's words onto the shoot (changed in place). The board's files
  // aren't words: they're given back, for the page to fetch and add.
  function applyClaudeInboxEntry(shoot, e, uid) {
    if (e.type === 'shots') {
      shoot.shotList = Array.isArray(shoot.shotList) ? shoot.shotList : [];
      shotsOf(e).forEach((s) => {
        const starred = s.startsWith('*');
        shoot.shotList.push({ text: s.replace(/^\*\s*/, ''), checked: false, ...(starred ? { starred: true } : {}) });
      });
    } else if (e.type === 'notes') {
      const was = words(shoot.shootingNotes);
      shoot.shootingNotes = was ? `${was}\n\n${words(e.text)}` : words(e.text);
    } else if (e.type === 'talent') {
      shoot.talents = Array.isArray(shoot.talents) ? shoot.talents : [];
      const handle = handleOf(e.instagram);
      const there = shoot.talents.find(t => same(t.name, e.name));
      if (there) {
        there.socialHandles = Array.isArray(there.socialHandles) ? there.socialHandles : [];
        if (handle && !there.socialHandles.some(h => h.platform === 'instagram' && same(h.handle, handle))) there.socialHandles.push({ platform: 'instagram', handle });
      } else {
        shoot.talents.push({ id: uid(), name: words(e.name), socialHandles: handle ? [{ platform: 'instagram', handle }] : [], photo: '' });
      }
    } else if (e.type === 'board') {
      const link = linkOf(e);
      shoot.references = Array.isArray(shoot.references) ? shoot.references : [];
      if (link && !shoot.references.includes(link)) shoot.references.push(link);
      return filesOf(e);
    } else {
      shoot.deadline = words(e.date);
    }
    return [];
  }
};
