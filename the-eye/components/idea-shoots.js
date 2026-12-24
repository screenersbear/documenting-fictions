// Ref's ideas as shoots (Starky, 23 Dec: "ideas in ref should become shoots
// with an idea status in the eye"). Each idea kept in Ref is an Idea shoot
// here too, made once: its id comes from the idea's, so two devices make the
// same shoot and not two, and it says which idea it's from (refIdeaId). The
// ideas that have had theirs are remembered (state.ideaShoots, synced), so a
// shoot he deletes stays deleted. An idea Ref made from a shoot here
// (idea.shootId, ref/data/eye-ideas.js) is only joined to that shoot. Plain
// records (no page); data/idea-shoots-in.js reads Ref and saves.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaShoots = function addIdeaShoots(ed) {
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const list = v => (Array.isArray(v) ? v : []);

  const ideaShootId = ideaId => `idea-${ideaId}`;

  // What's to do for these ideas: { make: [ideas with no shoot yet],
  // join: [{ shootId, ideaId }] }. Not made: one put away, one tried on a
  // shoot already, one whose shoot was made before (still here or deleted).
  function ideaShootPlan(ideas, state) {
    const shoots = list(state && state.shoots).filter(Boolean);
    const had = new Set(list(state && state.ideaShoots));
    const byId = new Map(shoots.map(s => [s.id, s]));
    shoots.forEach((s) => {
      if (text(s.refIdeaId)) had.add(s.refIdeaId);
      list(s.triedIdeas).forEach(t => t && had.add(t.id));
    });
    const make = [];
    const join = [];
    list(ideas).forEach((i) => {
      if (!i || !text(i.id)) return;
      if (text(i.shootId)) {
        const s = byId.get(i.shootId);
        if (s && !text(s.refIdeaId)) join.push({ shootId: s.id, ideaId: i.id });
      } else if (i.putAway !== true && !had.has(i.id) && !byId.has(ideaShootId(i.id))) make.push(i);
    });
    return { make, join };
  }

  // The idea as a shoot: a blank one (an Idea), named for it, its note as
  // the premise, the people it's for as talent ([{ name, instagram }]).
  function shootFromIdea(idea, people) {
    return {
      ...ed.blankShootRecord(ideaShootId(idea.id)),
      title: text(idea.name) || 'New idea',
      premise: text(idea.note),
      talents: list(people).filter(p => p && text(p.name))
        .map(p => ({ id: ed.uid(), name: text(p.name), socialHandles: text(p.instagram) ? [{ platform: 'instagram', handle: text(p.instagram) }] : [], photo: '' })),
      refIdeaId: idea.id,
    };
  }

  // The remembered ideas with these too, each once.
  const withIdeaShoots = (had, ids) => [...new Set([...list(had), ...ids])];

  Object.assign(ed, { ideaShootId, ideaShootPlan, shootFromIdea, withIdeaShoots });
};
