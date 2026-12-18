// Ideas from Ref (Starky, 10 Dec): the shots he wants to try, kept in Ref's
// Ideas (ref/data/ideas.js). Here: which to show (not put away, newest
// change first), a shot on the list made from one (marked with the idea),
// the shoot's note that it was tried (shoot.triedIdeas: { id, name, at },
// each once, which Ref reads), the ideas a shoot tried, and a final marked
// as showing one (its ideaIds). Plain words and lists; data/ref-ideas.js
// reads Ref's database.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaShots = function addIdeaShots(ed) {
  const KINDS = { technique: 'Technique', prop: 'Prop', concept: 'Concept' };
  const text = v => (typeof v === 'string' ? v.trim() : '');
  const list = v => (Array.isArray(v) ? v : []);

  // A kind's name ('Prop'), or '' for none.
  const ideaKindName = key => (Object.prototype.hasOwnProperty.call(KINDS, key) ? KINDS[key] : '');

  // Ref's ideas as The Eye shows them: [{ id, name, kind, note, photoIds,
  // tags, createdAt }] (tags: the Ref tags its photos are filed under, read
  // by data/ref-ideas.js; createdAt for the season check-in's ideas still
  // untried), not put away, newest change first.
  function ideasToShow(ideas) {
    return list(ideas)
      .filter(i => i && text(i.id) && i.putAway !== true)
      .sort((a, b) => text(b.updatedAt).localeCompare(text(a.updatedAt)))
      .map(i => ({ id: i.id, name: text(i.name) || 'New idea', kind: ideaKindName(i.kind) ? i.kind : '', note: text(i.note), photoIds: list(i.photoIds).filter(x => text(x)), tags: list(i.tags).filter(x => text(x)), createdAt: text(i.createdAt) }));
  }

  // The shot list with the idea as a shot at the end, marked with it, unless
  // a shot from it is there already: { list, added }.
  function withIdeaShot(shots, idea) {
    const now = list(shots);
    if (now.some(s => s && s.ideaId === idea.id)) return { list: now, added: false };
    return { list: [...now, { text: idea.name, checked: false, ideaId: idea.id, ideaName: idea.name }], added: true };
  }

  // The shoot's tried ideas with this one (once, when first tried). at: an ISO time.
  function withTried(tried, idea, at) {
    const now = list(tried).filter(t => t && text(t.id));
    if (now.some(t => t.id === idea.id)) return now;
    return [...now, { id: idea.id, name: text(idea.name) || 'New idea', at }];
  }

  // The shoot's tried ideas with how it went written on this one (added as
  // tried if it wasn't, from a checked shot). '' takes the words off.
  function withTriedHow(tried, idea, how, at) {
    const now = withTried(tried, idea, at);
    const words = text(how).slice(0, 1000);
    return now.map(t => {
      if (t.id !== idea.id) return t;
      const next = { ...t };
      if (words) next.how = words; else delete next.how;
      return next;
    });
  }

  // The tried ideas to ask "How did it go?" about: not answered yet, the
  // three tried most recently at most ({ id, name }).
  function ideasToAskHow(shoot) {
    const said = list(shoot && shoot.triedIdeas).filter(t => t && text(t.how)).map(t => t.id);
    return ideasTried(shoot).filter(i => !said.includes(i.id)).slice(-3);
  }

  // The names of the ideas a final shows, as the shoot knows them (marking
  // one keeps it as tried there), in the order it was marked.
  function ideaNamesOn(final, shoot) {
    const tried = ideasTried(shoot);
    return list(final && final.ideaIds).map(id => (tried.find(t => t.id === id) || {}).name).filter(Boolean);
  }

  // True once the shoot has tried this idea.
  const triedHere = (shoot, id) => list(shoot && shoot.triedIdeas).some(t => t && t.id === id);

  // The ideas this shoot tried, as { id, name }: the ones it says it tried,
  // then any checked shots made from one.
  function ideasTried(shoot) {
    const out = [];
    const add = (id, name) => { if (text(id) && !out.some(o => o.id === id)) out.push({ id, name: text(name) || 'New idea' }); };
    list(shoot && shoot.triedIdeas).forEach(t => t && add(t.id, t.name));
    list(shoot && shoot.shotList).forEach(s => s && s.checked && add(s.ideaId, s.ideaName || s.text));
    return out;
  }

  // A final marked as showing the idea, or no longer (a new object).
  function withIdeaOn(final, id, on) {
    const ids = list(final && final.ideaIds).filter(x => x !== id);
    const next = { ...final, ideaIds: on ? [...ids, id] : ids };
    if (!next.ideaIds.length) delete next.ideaIds;
    return next;
  }
  const showsIdea = (final, id) => list(final && final.ideaIds).includes(id);

  // The next idea to show after this one (the first after the last), or null.
  function nextIdea(ideas, lastId) {
    const all = list(ideas);
    if (!all.length) return null;
    const at = all.findIndex(i => i.id === lastId);
    return all[(at + 1) % all.length];
  }

  // The examples sheet's question.
  const exampleQuestion = (name, n) => `${n === 1 ? 'Is this' : 'Were any of these'} an example of ${text(name) || 'this idea'}?`;

  Object.assign(ed, { ideaKindName, ideasToShow, withIdeaShot, withTried, withTriedHow, ideasToAskHow, ideaNamesOn, triedHere, ideasTried, withIdeaOn, showsIdea, nextIdea, exampleQuestion });
};
