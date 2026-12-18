// data/pencil.js: what the pencil sheet on the shelf works from (Starky, 18
// Dec): the loose notes you jot there (kept on this device, df-notes, with
// the shelf's old Yours list moved in once), which shoot is today (Start the
// shoot), and the guesses at where a note goes: about someone in Rounds, with
// a shoot in The Eye, or an idea for Ref. Plain word matching on names and
// titles, nothing sent anywhere. Loaded by the shelf before its pages.
(function () {
  'use strict';
  const NOTES_KEY = 'df-notes';
  const OLD_KEY = 'df-yours'; // the shelf's Yours list, before the pencil sheet
  const MOST = 400; // characters in one note
  const IDEA_WORDS = 8; // a note this long, about no one and no shoot, may be an idea

  const text = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const read = (store, k) => {
    try { const v = JSON.parse(store.getItem(k)); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  };
  const write = (store, k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  // ---------- Loose notes ----------
  // [{ id, text, at }], newest first.
  const cleanNote = (x) => (x && typeof x.id === 'string' && x.id && text(x.text)
    ? { id: x.id, text: text(x.text).slice(0, MOST), at: typeof x.at === 'string' ? x.at : '' } : null);
  const readNotes = (store) => read(store, NOTES_KEY).map(cleanNote).filter(Boolean);
  let made = 0;
  const newId = (now) => `n${now.getTime().toString(36)}${(made++).toString(36)}`;
  // Adds one at the top: the note, or null for empty words or when storage fails.
  function addNote(store, words, now = new Date()) {
    const t = text(words).slice(0, MOST);
    if (!t) return null;
    const note = { id: newId(now), text: t, at: now.toISOString() };
    return write(store, NOTES_KEY, [note, ...readNotes(store)]) ? note : null;
  }
  // Takes one off (filed somewhere, or let go); gives what's left.
  function dropNote(store, id) {
    const left = readNotes(store).filter((n) => n.id !== id);
    write(store, NOTES_KEY, left);
    return left;
  }
  // The shelf's old Yours list becomes loose notes, once: gives how many moved.
  function moveOld(store) {
    const old = read(store, OLD_KEY).filter((x) => x && typeof x.id === 'string' && text(x.title));
    let gone = false;
    try { gone = store.getItem(OLD_KEY) != null; } catch (e) { return 0; }
    if (!gone) return 0;
    const have = readNotes(store);
    const moved = old.filter((x) => !have.some((n) => n.id === x.id))
      .map((x) => ({ id: x.id, text: text(x.title).slice(0, MOST), at: typeof x.at === 'string' ? x.at : '' }));
    if (!write(store, NOTES_KEY, [...have, ...moved])) return 0;
    try { store.removeItem(OLD_KEY); } catch (e) { /* tried again next time */ }
    return moved.length;
  }

  // ---------- Today's shoot ----------
  // The shoot dated today (an idea not yet set isn't one), earliest start first.
  function todayShoot(shoots, today) {
    const on = (Array.isArray(shoots) ? shoots : []).filter((s) => s && s.id && s.date === today && s.status !== 'prospect');
    on.sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));
    return on[0] || null;
  }

  // A note filed with a shoot: The Eye's saved things with the words on a
  // line of their own under the shoot's notes (generalNotes). null when the
  // shoot isn't there or there are no words.
  function noteOnShoot(state, shootId, words) {
    const t = text(words);
    const shoots = state && Array.isArray(state.shoots) ? state.shoots : [];
    if (!t || !shoots.some((x) => x && x.id === shootId)) return null;
    return { ...state, shoots: shoots.map((x) => (x && x.id === shootId ? { ...x, generalNotes: [String(x.generalNotes || '').trim(), t].filter(Boolean).join('\n') } : x)) };
  }

  // ---------- Guesses ----------
  const lower = (s) => text(s).toLowerCase();
  const wordsOf = (s) => lower(s).match(/[\p{L}\p{N}']+/gu) || [];
  // Words in a shoot's title too plain to say which shoot a note is about.
  const PLAIN = new Set(['shoot', 'shoots', 'with', 'session', 'photo', 'photos', 'portrait', 'portraits', 'test', 'the', 'and', 'for', 'from', 'idea', 'new']);
  const firstName = (name) => text(name).split(' ')[0];
  // Someone in Rounds the note names (their whole name first, else their
  // first name, two letters or more): { id: their Rounds id, name }, or null.
  function aboutWho(note, people) {
    const said = ` ${wordsOf(note).join(' ')} `;
    let best = null;
    for (const p of Array.isArray(people) ? people : []) {
      if (!p || !text(p.roundsId) || !text(p.name)) continue;
      const whole = wordsOf(p.name).join(' ');
      const first = wordsOf(firstName(p.name)).join(' ');
      const score = whole.length > 1 && said.includes(` ${whole} `) ? 2 : first.length > 1 && said.includes(` ${first} `) ? 1 : 0;
      if (score && (!best || score > best.score)) best = { score, id: p.roundsId, name: text(p.name) };
    }
    return best && { id: best.id, name: best.name };
  }
  // A shoot whose title shares a telling word (four letters or more) with the
  // note: the most shared, a coming one before a past one. { id, title }, or null.
  function goesWith(note, shoots, today = '') {
    const said = new Set(wordsOf(note));
    let best = null;
    for (const s of Array.isArray(shoots) ? shoots : []) {
      if (!s || !s.id || !text(s.title)) continue;
      const shared = [...new Set(wordsOf(s.title))].filter((w) => w.length >= 4 && !PLAIN.has(w) && said.has(w)).length;
      if (!shared) continue;
      const coming = String(s.date || '') >= today ? 1 : 0;
      if (!best || shared > best.shared || (shared === best.shared && coming > best.coming)) best = { shared, coming, id: s.id, title: text(s.title) };
    }
    return best && { id: best.id, title: best.title };
  }
  // While typing: where it might go, best first. Ref is always offered last.
  // [{ to: 'rounds' | 'the-eye' | 'ref', id, label }]
  function guessesFor(note, { people = [], shoots = [], today = '' } = {}) {
    if (!text(note)) return [];
    const out = [];
    const who = aboutWho(note, people);
    if (who) out.push({ to: 'rounds', id: who.id, label: `About ${firstName(who.name)}?` });
    const shoot = goesWith(note, shoots, today);
    if (shoot) out.push({ to: 'the-eye', id: shoot.id, label: `Goes with ${shoot.title}?` });
    out.push({ to: 'ref', id: '', label: 'An idea for Ref?' });
    return out;
  }
  // A kept note's one guess: someone, else a shoot, else an idea when it's
  // long enough to be one; null for none yet.
  function guessOf(note, ctx = {}) {
    const g = guessesFor(note, ctx);
    if (g.length > 1) return g[0];
    return wordsOf(note).length >= IDEA_WORDS ? { to: 'ref', id: '', label: 'New idea in Ref?' } : null;
  }

  window.DFPencil = { NOTES_KEY, OLD_KEY, MOST, readNotes, addNote, dropNote, moveOld, todayShoot, noteOnShoot, aboutWho, goesWith, guessesFor, guessOf };
})();
