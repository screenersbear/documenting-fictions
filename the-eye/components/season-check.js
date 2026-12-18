// The season check-in (Starky, 18 Dec): every three months, in place of that
// Monday's brief, four short questions about the season just gone (what
// kept coming up in your lessons, which ideas you tried, the final that
// feels most like you, one stretch for next season), saved as a Reflections
// entry. It waits on the Today card all season until it's answered or set
// aside, and one set aside (or missed) stays in Reflections to answer later.
// Seasons as they fall in the northern half of the world: Winter is December to February (named
// for the year it starts in), then Spring, Summer and Fall. Here: the
// seasons, which check-in is waiting, what it shows, and the entry it makes.
// Plain lists and words (no page), so it's unit tested
// (tests/unit/the-eye/season-check.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSeasonCheck = function addSeasonCheck(ed) {
  const NAMES = ['Winter', 'Spring', 'Summer', 'Fall'];
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const list = v => (Array.isArray(v) ? v : []);
  const LOOK_BACK = 4; // seasons a missed check-in stays open for, a year

  // The season a day (2026-12-18) is in: { key: '2026-12', name: 'Winter',
  // label: 'Winter 2026', start: '2026-12-01', end: '2027-02-28' }.
  function seasonOf(day) {
    const y = Number(day.slice(0, 4));
    const m = Number(day.slice(5, 7));
    const idx = Math.floor((m % 12) / 3);
    const startMonth = idx === 0 ? 12 : idx * 3;
    const startYear = m < 3 ? y - 1 : y;
    return {
      key: `${startYear}-${pad(startMonth)}`,
      name: NAMES[idx],
      label: `${NAMES[idx]} ${startYear}`,
      start: `${startYear}-${pad(startMonth)}-01`,
      end: ymd(new Date(startYear, startMonth + 2, 0)),
    };
  }

  // The season before this one.
  function seasonBefore(season) {
    const [y, m] = season.start.split('-').map(Number);
    return seasonOf(ymd(new Date(y, m - 1, 0)));
  }

  // The first Monday on or after a day.
  function firstMondayOf(day) {
    const [y, m, d] = day.split('-').map(Number);
    const t = new Date(y, m - 1, d, 12);
    t.setDate(d + ((8 - t.getDay()) % 7));
    return ymd(t);
  }

  // Shot in the season: a date in it and Captured or later.
  const shotIn = season => ed.state.shoots.filter(s => s.date && s.date >= season.start && s.date <= season.end
    && ed.POST_CAPTURE_STATUSES.includes(s.status));
  const answered = key => ed.state.journalEntries.some(e => e.kind === 'season' && e.season === key);

  // Whether a prompt ('season:2026-09', 'dig:<shoot id>') has been set aside.
  const promptAside = key => list(ed.state.promptsSetAside).includes(key);
  // Set aside (it stays in Reflections), or brought back to the Today card.
  function setPromptAside(key) {
    if (promptAside(key)) return;
    ed.state.promptsSetAside = [...list(ed.state.promptsSetAside), key];
    ed.saveState();
  }
  function bringPromptBack(key) {
    if (!promptAside(key)) return;
    ed.state.promptsSetAside = list(ed.state.promptsSetAside).filter(k => k !== key);
    ed.saveState();
  }

  // The check-in waiting on the Today card: last season's, from the first
  // Monday of this one, while it has shoots and isn't answered or set aside.
  function seasonCheckDue() {
    const today = ed.effectiveReportDateStr();
    const now = seasonOf(today);
    if (today < firstMondayOf(now.start)) return null;
    const last = seasonBefore(now);
    if (!shotIn(last).length || answered(last.key) || promptAside(`season:${last.key}`)) return null;
    return last;
  }

  // On the first Monday of a season with a check-in waiting, it comes in
  // place of the Monday brief.
  function seasonTakesMonday() {
    const today = ed.effectiveReportDateStr();
    return today === firstMondayOf(seasonOf(today).start) && seasonCheckDue() !== null;
  }

  // Check-ins still to answer, newest first: the past year's seasons with
  // shoots and no check-in (set aside, missed or waiting), for Reflections.
  function seasonsOpen() {
    const out = [];
    let s = seasonOf(ed.effectiveReportDateStr());
    for (let i = 0; i < LOOK_BACK; i++) {
      s = seasonBefore(s);
      if (shotIn(s).length && !answered(s.key)) out.push(s);
    }
    return out;
  }

  // What the check-in shows beside its questions: the season's lessons (and
  // which came back), the ideas tried on its shoots, ideas from Ref still
  // untried three months on (ideas: [{ id, name, createdAt }]), its shoots
  // (for picking a final), and the stretch picked last season.
  function seasonFacts(season, ideas) {
    const shoots = shotIn(season).sort((a, b) => a.date.localeCompare(b.date));
    const lessons = shoots.filter(s => text(s.lessonsLearned))
      .map(s => ({ shootId: s.id, name: ed.shootDisplayName(s), text: text(s.lessonsLearned), again: !!s.lessonEcho }));
    const tried = [];
    ed.state.shoots.forEach(s => list(s.triedIdeas).forEach((t) => {
      const day = text(t && t.at).slice(0, 10);
      if (day >= season.start && day <= season.end) tried.push({ name: text(t.name) || 'An idea', shootName: ed.shootDisplayName(s), how: text(t.how) });
    }));
    const triedIds = new Set(ed.state.shoots.flatMap(s => list(s.triedIdeas).map(t => t && t.id)));
    const [y, m, d] = ed.effectiveReportDateStr().split('-').map(Number);
    const old = ymd(new Date(y, m - 1, d - 90));
    const waiting = list(ideas).filter(i => i && !triedIds.has(i.id) && text(i.createdAt) && text(i.createdAt).slice(0, 10) <= old).map(i => i.name);
    const before = ed.state.journalEntries.find(e => e.kind === 'season' && e.season === seasonBefore(season).key);
    return { lessons, tried, waiting, shoots, lastStretch: before && before.answers ? text(before.answers.stretch) : '' };
  }

  // The Reflections entry: its words read as a page of its own, and the
  // answers kept apart. final: the picked final ({ shootId, index }) or null.
  function seasonEntry(season, answers, final) {
    const a = answers || {};
    const parts = [
      ['What kept coming up', a.lessons],
      ['Ideas I tried', a.ideas],
      ['Most like me', a.final],
      ['One stretch for next season', a.stretch],
    ].filter(([, v]) => text(v)).map(([q, v]) => `${q}: ${text(v)}`);
    return {
      id: ed.uid(),
      kind: 'season',
      season: season.key,
      title: `${season.label} check-in`,
      body: parts.join('\n\n'),
      tags: [],
      createdAt: ed.todayStr(),
      answers: { lessons: text(a.lessons), ideas: text(a.ideas), final: text(a.final), stretch: text(a.stretch) },
      finalPick: final && final.shootId ? { shootId: final.shootId, index: Number(final.index) || 0 } : null,
    };
  }

  Object.assign(ed, { seasonOf, seasonBefore, firstMondayOf, seasonCheckDue, seasonTakesMonday, seasonsOpen, seasonFacts, seasonEntry, promptAside, setPromptAside, bringPromptBack });
};
