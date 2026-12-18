// Lessons that keep coming back (Starky, 18 Dec). Under a shoot's lessons a
// quiet "Run into this before?": yes shows his last few lessons to pick the
// one this echoes (shoot.lessonEcho: that shoot's id). A lesson that came
// back offers "Dig into it" (waiting on the Today card like the other
// prompts): why it keeps happening, the shoots of the same kind where it
// came up, and one thing to try next shoot, saved as a Pattern in
// Reflections. Its try-next line shows in Shoot mode at the next shoot.
// No word matching: he picks the lesson himself. Plain lists (no page), so
// it's unit tested (tests/unit/the-eye/lesson-echoes.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addLessonEchoes = function addLessonEchoes(ed) {
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const list = v => (Array.isArray(v) ? v : []);
  const RECENT = 5; // lessons to pick from
  const SAME_KIND = 12; // shoots to tick from
  const byDateDown = (a, b) => (b.date || '').localeCompare(a.date || '');
  const shot = s => ed.POST_CAPTURE_STATUSES.includes(s.status);
  const shootOf = id => ed.state.shoots.find(s => s.id === id) || null;
  const patterns = () => ed.state.journalEntries.filter(e => e.kind === 'pattern');

  // His last few lessons from other shoots, newest first: [{ id, name, date, text }].
  function recentLessons(shoot) {
    return ed.state.shoots.filter(s => s.id !== shoot.id && shot(s) && text(s.lessonsLearned))
      .sort(byDateDown).slice(0, RECENT)
      .map(s => ({ id: s.id, name: ed.shootDisplayName(s), date: s.date || '', text: text(s.lessonsLearned) }));
  }

  // The shoot whose lesson this one echoes, or null (none, or since deleted).
  const lessonEchoOf = shoot => (shoot && shoot.lessonEcho ? shootOf(shoot.lessonEcho) : null);

  // Lessons that came back, between two days (for the season check-in and
  // Your year): [{ shootId, name, text, echoName }].
  function repeatedLessons(from, to) {
    return ed.state.shoots.filter(s => s.date >= from && s.date <= to && text(s.lessonsLearned) && lessonEchoOf(s))
      .map(s => ({ shootId: s.id, name: ed.shootDisplayName(s), text: text(s.lessonsLearned), echoName: ed.shootDisplayName(lessonEchoOf(s)) }));
  }

  // Repeats with no Pattern yet, set aside or not (for Reflections):
  // [{ id, name, echoName }].
  function digsOpen() {
    const dug = new Set(patterns().map(e => e.fromShootId));
    return ed.state.shoots.filter(s => lessonEchoOf(s) && !dug.has(s.id))
      .map(s => ({ id: s.id, name: ed.shootDisplayName(s), echoName: ed.shootDisplayName(lessonEchoOf(s)) }));
  }

  // The ones not set aside, for the Today card.
  const digsWaiting = () => digsOpen().filter(d => !ed.promptAside(`dig:${d.id}`));

  // Other shot shoots of the same kind, newest first, to tick where it came up.
  function sameKindShoots(shoot) {
    if (!shoot.category) return [];
    return ed.state.shoots.filter(s => s.id !== shoot.id && s.category === shoot.category && shot(s))
      .sort(byDateDown).slice(0, SAME_KIND);
  }

  // The Pattern entry for a lesson that came back. answers: { why, shootIds
  // (the ones ticked), tryNext }.
  function patternEntry(shoot, answers) {
    const a = answers || {};
    const echo = lessonEchoOf(shoot);
    const lesson = text(shoot.lessonsLearned);
    const ids = [...new Set([shoot.id, ...(echo ? [echo.id] : []), ...list(a.shootIds)])];
    const parts = [
      ['The lesson', lesson],
      ['Why it keeps happening', a.why],
      ['Where it came up', ids.map(shootOf).filter(Boolean).map(ed.shootDisplayName).join(', ')],
      ['To try next shoot', a.tryNext],
    ].filter(([, v]) => text(v)).map(([q, v]) => `${q}: ${text(v)}`);
    return {
      id: ed.uid(),
      kind: 'pattern',
      title: lesson.split(/\s+/).slice(0, 8).join(' ') || 'A lesson that came back',
      body: parts.join('\n\n'),
      tags: [],
      createdAt: ed.todayStr(),
      fromShootId: shoot.id,
      shootIds: ids,
      why: text(a.why),
      tryNext: text(a.tryNext),
      nextShootId: null,
    };
  }

  // The Patterns whose try-next line is for this shoot: one it's been shown
  // at, or one not yet shown that was written before it and isn't about it.
  function tryNextFor(shoot) {
    return patterns().filter(e => text(e.tryNext) && (e.nextShootId === shoot.id
      || (!e.nextShootId && !list(e.shootIds).includes(shoot.id) && (shoot.date || ed.todayStr()) >= e.createdAt)));
  }

  // Shown at this shoot: each one not yet shown is now this shoot's. True when any changed.
  function claimTryNext(shoot) {
    const fresh = tryNextFor(shoot).filter(e => !e.nextShootId);
    fresh.forEach((e) => { e.nextShootId = shoot.id; });
    return fresh.length > 0;
  }

  Object.assign(ed, { recentLessons, lessonEchoOf, repeatedLessons, digsOpen, digsWaiting, sameKindShoots, patternEntry, tryNextFor, claimTryNext });
};
