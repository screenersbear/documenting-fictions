// Ref's ideas brought in as Idea shoots (Starky, 23 Dec), once each time The
// Eye opens. It waits for the first sync turn (data/sync.js), so a shoot
// another device already made and filled in is here first and is never
// written over by a new blank one. An idea's photos go on its shoot's mood
// board. What to make: components/idea-shoots.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaShootsIn = function addIdeaShootsIn(ed) {
  Object.assign(ed, { takeIdeaShoots });
  let started = false;

  // Who an idea is for, with their Instagram when the one list of people has it.
  async function peopleFor(idea) {
    const D = window.DFData;
    let dream = [];
    try { dream = JSON.parse(localStorage.getItem('df-dream')) || []; } catch (e) { /* no Dream list here */ }
    const listed = (Array.isArray(idea.dream) ? idea.dream : [])
      .map(id => (Array.isArray(dream) ? dream : []).find(e => e && e.id === id && e.kind !== 'brand')).filter(Boolean);
    const all = D ? await D.peopleAll().catch(() => []) : [];
    const known = (Array.isArray(idea.people) ? idea.people : []).filter(p => p && p.name);
    return [...listed.map(e => ({ name: e.name, record: D && D.findPerson(all, { name: e.name }) })),
      ...known.map(p => ({ name: p.name, record: all.find(r => r.id === p.id) }))]
      .map(p => ({ name: p.name, instagram: (p.record && p.record.instagram) || '' }));
  }

  async function boardFor(idea) {
    const ids = Array.isArray(idea.photoIds) ? idea.photoIds : [];
    if (!ids.length) return [];
    const blobs = await ed.refIdeaPictures(ids, true);
    const srcs = await Promise.all([...blobs.values()].map(b => ed.resizeImageFile(b, 1280, 0.72)));
    return srcs.map(src => ({ src, caption: '' }));
  }

  async function take() {
    const ideas = await ed.refIdeaRecords();
    const ready = [];
    for (const idea of ed.ideaShootPlan(ideas, ed.state).make) {
      ready.push({ idea, people: await peopleFor(idea), board: await boardFor(idea).catch(() => []) });
    }
    // Asked again now: a sync may have brought some in meanwhile.
    const plan = ed.ideaShootPlan(ideas, ed.state);
    const make = ready.filter(r => plan.make.some(i => i.id === r.idea.id));
    if (!make.length && !plan.join.length) return;
    plan.join.forEach((j) => { ed.state.shoots.find(s => s.id === j.shootId).refIdeaId = j.ideaId; });
    const shoots = make.map(r => ed.shootFromIdea(r.idea, r.people));
    ed.state.shoots.push(...shoots);
    ed.state.ideaShoots = ed.withIdeaShoots(ed.state.ideaShoots, [...make.map(r => r.idea.id), ...plan.join.map(j => j.ideaId)]);
    ed.saveState();
    for (let i = 0; i < make.length; i++) {
      if (make[i].board.length) await ed.idbSetImages(shoots[i].id, make[i].board).catch(ed.noteStorageFull);
    }
    if (shoots.length) ed.renderAll();
  }

  function takeIdeaShoots() {
    if (started) return;
    started = true;
    take().catch(console.error);
  }
};
