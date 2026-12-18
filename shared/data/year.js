// The year (round 2, connect/15; a growth recap since Dec 18): how you grew
// as a photographer, for the year page on the shelf. Each notebook writes its
// own numbers for each year, a moment after each change (when it tells the
// person list): The Eye the shoots made, the ideas tried and the kinds and
// styles tried for the first time (eyeGrowth), Rounds the new collaborators,
// the people shot with twice or more and who you shot with last year but not
// this one (rounds/data/year-tally.js), Ref the boards made, Layouts the
// posts. Kept on this phone, one key per notebook, written only by that
// notebook: { at, years: { '2026': { boards: 9, kinds: ['Beauty'] } } }
// (whole counts, and short lists of words). Nothing here reads a notebook's
// database. window.DFYear.
(function () {
  'use strict';
  const { nowIso } = window.DFDataParts;
  const KEY = (app) => `df-year-${app}`;
  const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const isYear = (y) => /^\d{4}$/.test(y);
  const count = (n) => (Number.isInteger(n) && n > 0 ? n : 0);
  // The year of a day or a time ('2026-11-15', '2026-11-15T10:00:00Z'), '' for none.
  const yearOf = (day) => (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}/.test(day) ? day.slice(0, 4) : '');

  // How many of the items fall in each year, by their day: { '2026': 9 }.
  function countByYear(items, dayOf) {
    const out = {};
    for (const x of Array.isArray(items) ? items : []) {
      const y = x ? yearOf(dayOf(x)) : '';
      if (y) out[y] = (out[y] || 0) + 1;
    }
    return out;
  }
  // { boards: { '2026': 9 } } turned round: { '2026': { boards: 9 } }.
  function byYear(counts) {
    const out = {};
    for (const [name, years] of Object.entries(counts || {})) {
      for (const [y, n] of Object.entries(years || {})) (out[y] = out[y] || {})[name] = n;
    }
    return out;
  }
  // The Eye's shoots that were shot (captured, or anything after), by their day.
  const SHOT = ['captured', 'waiting_for_selects', 'editing', 'rough_cut', 'client_review', 'revisions', 'delivered'];
  const shootsByYear = (shoots) => countByYear((Array.isArray(shoots) ? shoots : []).filter((s) => s && SHOT.includes(s.status)), (s) => s.date);

  // The kinds and styles tried for the first time, and the ideas tried, each
  // year, from The Eye's shoots shot (in the order they were shot): a kind or
  // a style counts in the year of its first shoot. kindOf(shoot) is the
  // shoot's kind in words ('' for none). { '2026': { shoots, ideas, kinds, styles } }.
  function eyeGrowth(shoots, kindOf) {
    const shot = (Array.isArray(shoots) ? shoots : []).filter((s) => s && SHOT.includes(s.status) && yearOf(s.date))
      .sort((a, b) => a.date.localeCompare(b.date));
    const out = {};
    const seen = new Set();
    const one = (y) => (out[y] = out[y] || { shoots: 0, ideas: 0, kinds: [], styles: [] });
    const first = (y, list, word) => {
      const w = typeof word === 'string' ? word.trim() : '';
      if (w && !seen.has(`${list} ${w.toLowerCase()}`)) { seen.add(`${list} ${w.toLowerCase()}`); one(y)[list].push(w); }
    };
    const ideas = new Set();
    for (const s of shot) {
      const y = yearOf(s.date);
      one(y).shoots += 1;
      first(y, 'kinds', kindOf(s));
      for (const t of Array.isArray(s.frameworkTags) ? s.frameworkTags : []) first(y, 'styles', t && t.tag);
      for (const t of Array.isArray(s.triedIdeas) ? s.triedIdeas : []) {
        if (t && t.id && !ideas.has(`${y} ${t.id}`)) { ideas.add(`${y} ${t.id}`); one(y).ideas += 1; }
      }
    }
    return out;
  }

  // A list kept on the year: words, each once, a dozen at most.
  const MOST = 12;
  const words = (list) => [...new Set(list.filter((w) => typeof w === 'string').map((w) => w.trim().slice(0, 60)).filter(Boolean))].slice(0, MOST);
  function cleanYears(years) {
    const out = {};
    for (const [y, v] of Object.entries(plain(years) ? years : {})) {
      if (!isYear(y) || !plain(v)) continue;
      const one = {};
      for (const [k, n] of Object.entries(v)) {
        if (Array.isArray(n)) { const w = words(n); if (w.length) one[k] = w; } else if (count(n)) one[k] = n;
      }
      out[y] = one;
    }
    return out;
  }
  function publishYear(app, years) {
    const clean = cleanYears(years);
    try { localStorage.setItem(KEY(app), JSON.stringify({ at: nowIso(), years: clean })); } catch (e) { /* storage full or blocked: the year page just doesn't know */ }
    return clean;
  }
  function readYear(app) {
    try {
      const v = JSON.parse(localStorage.getItem(KEY(app)));
      return v && plain(v.years) ? cleanYears(v.years) : {};
    } catch (e) { return {}; }
  }

  // The year page's numbers, each under its notebook's mark.
  const ROWS = [
    { app: 'the-eye', key: 'shoots', one: 'shoot made', many: 'shoots made' },
    { app: 'the-eye', key: 'ideas', one: 'idea tried', many: 'ideas tried' },
    { app: 'rounds', key: 'newPeople', one: 'new collaborator', many: 'new collaborators' },
    { app: 'rounds', key: 'twice', one: 'person shot with twice or more', many: 'people shot with twice or more' },
    { app: 'ref', key: 'boards', one: 'board made', many: 'boards made' },
    { app: 'contact-sheet', key: 'posts', one: 'post', many: 'posts' },
  ];
  // And its lists of words, under a label.
  const LISTS = [
    { app: 'the-eye', key: 'kinds', label: 'Kinds of shoot you tried for the first time' },
    { app: 'the-eye', key: 'styles', label: 'Styles you tried for the first time' },
    { app: 'rounds', key: 'faded', label: 'Shot with last year, not yet this year' },
  ];
  // One year as the page shows it: { year, rows: [{ app, n, words }], lists:
  // [{ app, label, words }] } (only the lists with words in them).
  function yearView(year) {
    const y = String(year);
    const of = (app) => readYear(app)[y] || {};
    const rows = ROWS.map((r) => { const n = count(of(r.app)[r.key]); return { app: r.app, n, words: n === 1 ? r.one : r.many }; });
    const lists = LISTS.map((l) => ({ app: l.app, label: l.label, words: of(l.app)[l.key] || [] })).filter((l) => l.words.length);
    return { year: y, rows, lists };
  }
  // The year the page shows on a day: this one in December, else last year's.
  // Nothing before the first December there was a page for (2026).
  const FIRST = 2026;
  function yearShown(today) {
    const y = Number(yearOf(today));
    if (!y) return null;
    const shown = today.slice(5, 7) === '12' ? y : y - 1;
    return shown >= FIRST ? shown : null;
  }

  window.DFYear = { yearOf, countByYear, byYear, shootsByYear, eyeGrowth, publishYear, readYear, ROWS, LISTS, yearView, yearShown };
})();
