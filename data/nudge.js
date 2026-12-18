// data/nudge.js: the pencil's bubble (Starky, 18 Dec). At most once a day a
// small bubble over the pencil button on the shelf says one creative nudge
// ("Try planning a new shoot concept?"). Tap it and it opens the matching
// step; Later puts it back for another day; left alone it fades, and that
// day's done. One from your own things first (someone on your Dream list with
// no idea yet), else one from a short list, a different one each day. Only
// plain words, on this device (df-nudge), nothing sent anywhere. The first
// day the shelf is opened has none, so a first look is just the shelf.
(function () {
  'use strict';
  const KEY = 'df-nudge';
  const LATER_DAYS = 2; // Later brings it back this many days on
  const REST_DAYS = 7; // one answered rests this long before it comes again

  // The short list: what it says and the step it opens (pages/shelf-bubble.js).
  const FIXED = [
    { id: 'plan', words: 'Try planning a new shoot concept?', go: 'idea' },
    { id: 'who', words: 'Anyone you want to work with?', go: 'dream' },
    { id: 'seen', words: 'Seen any cool images lately?', go: 'look' },
    { id: 'shoot', words: 'A shoot in mind? Start it in The Eye.', go: 'shoot' },
  ];

  const text = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  // Days from a to b, counted at noon so a clock change never makes one day two.
  const noon = (d) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd, 12); };
  const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
  function addDays(day, n) {
    const t = new Date(noon(day) + n * 864e5);
    return t.toISOString().slice(0, 10);
  }

  // What's kept: { since: the first day the shelf was opened, day: the last
  // day one was shown, later: [{ id, until }], answered: [{ id, day }] }, made
  // tidy whatever came in.
  function cleanState(v) {
    const s = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    const list = (x) => (Array.isArray(x) ? x : []);
    return {
      since: isDay(s.since) ? s.since : '',
      day: isDay(s.day) ? s.day : '',
      later: list(s.later).filter((x) => x && text(x.id) && isDay(x.until)).map((x) => ({ id: text(x.id), until: x.until })),
      answered: list(s.answered).filter((x) => x && text(x.id) && isDay(x.day)).map((x) => ({ id: text(x.id), day: x.day })),
    };
  }
  function readState(store) {
    try { return cleanState(JSON.parse(store.getItem(KEY))); } catch (e) { return cleanState(null); }
  }
  const writeState = (store, s) => { try { store.setItem(KEY, JSON.stringify(cleanState(s))); } catch (e) { /* private mode: it asks again */ } };

  // The nudges from your own things: someone (not a brand) on the Dream list
  // with no idea for them yet.
  function ownNudges(dream) {
    return (Array.isArray(dream) ? dream : [])
      .filter((e) => e && text(e.id) && text(e.name) && e.kind !== 'brand' && !text(e.idea))
      .map((e) => ({ id: `dream:${text(e.id)}`, words: `Got an idea for ${text(e.name).split(' ')[0]} yet?`, go: 'idea', dream: text(e.id) }));
  }

  // The first day the shelf is opened, kept once.
  const met = (state, today) => { const s = cleanState(state); return s.since || !isDay(today) ? s : { ...s, since: today }; };

  // Today's nudge, or null: none on the first day, none once one was shown today. One put off with
  // Later comes back first once its day comes, then your own, then the short
  // list from where the day puts you; one answered rests a week.
  function pick(state, today, { dream = [] } = {}) {
    const s = cleanState(state);
    if (!isDay(today) || !s.since || s.since >= today || s.day === today) return null;
    const resting = (id) => s.answered.some((a) => a.id === id && daysBetween(a.day, today) < REST_DAYS);
    const waiting = (id) => s.later.some((l) => l.id === id && l.until > today);
    const all = [...ownNudges(dream), ...FIXED];
    const back = s.later.filter((l) => l.until <= today).map((l) => all.find((n) => n.id === l.id)).find(Boolean);
    if (back) return back;
    const own = ownNudges(dream).find((n) => !resting(n.id) && !waiting(n.id));
    if (own) return own;
    const start = Math.abs(daysBetween('2026-01-01', today)) % FIXED.length;
    for (let k = 0; k < FIXED.length; k++) {
      const n = FIXED[(start + k) % FIXED.length];
      if (!resting(n.id) && !waiting(n.id)) return n;
    }
    return null;
  }

  // What each answer keeps. Shown: that's today's. Later: back in two days.
  // Tapped: rests a week. (Each also counts as today's.)
  const shown = (state, today) => ({ ...cleanState(state), day: today });
  function later(state, id, today) {
    const s = shown(state, today);
    return { ...s, later: [...s.later.filter((l) => l.id !== id), { id, until: addDays(today, LATER_DAYS) }] };
  }
  function answered(state, id, today) {
    const s = shown(state, today);
    return { ...s, later: s.later.filter((l) => l.id !== id), answered: [...s.answered.filter((a) => a.id !== id && daysBetween(a.day, today) < REST_DAYS), { id, day: today }] };
  }

  window.DFNudge = { KEY, FIXED, LATER_DAYS, REST_DAYS, addDays, cleanState, readState, writeState, ownNudges, met, pick, shown, later, answered };
})();
