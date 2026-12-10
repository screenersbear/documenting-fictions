// Ideas in Shoot mode (Starky, 10 Dec): the Ideas pill beside Wild card
// shows one idea kept in Ref's Ideas (data/ref-ideas.js) at a time, with its
// photos, kind and note. The ideas on this shoot's list come first, then the
// rest, the ones that fit the shoot's tags first (components/idea-fit.js);
// Another shows the next. Tried it keeps it with the shoot
// (pages/shoot/idea-tried.js), which Ref shows on the idea.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addShootModeIdeaCard = function addShootModeIdeaCard(ed) {
  const $ = id => document.getElementById(id);
  const overlay = $('shootModeIdeaOverlay');
  let ideas = []; // in the order shown, read when the pill is tapped
  let shown = null;

  const shoot = () => ed.state.shoots.find(s => s.id === ed.getShootModeShootId());

  // This shoot's list's ideas first, in list order, then the others, the
  // ones that fit its tags first.
  function inOrder(all, s) {
    const sorted = ed.ideasByTags(all, ed.shootTagNames(s));
    const onList = ((s && s.shotList) || []).map(x => x && x.ideaId).filter(Boolean);
    const first = onList.map(id => sorted.find(i => i.id === id)).filter(Boolean);
    return [...new Set(first)].concat(sorted.filter(i => !onList.includes(i.id)));
  }

  async function draw(idea) {
    shown = idea;
    $('shootModeIdeaName').textContent = idea ? idea.name : 'No ideas yet';
    $('shootModeIdeaKind').textContent = idea ? [ed.ideaKindName(idea.kind), ed.fitsWords(idea.fits)].filter(Boolean).join(' · ') : '';
    $('shootModeIdeaNote').textContent = idea ? idea.note
      : "Keep the shots you want to try in Ref's Ideas, and they show up here.";
    $('shootModeIdeaAnotherBtn').hidden = ideas.length < 2;
    syncTried();
    const box = $('shootModeIdeaPhotos');
    box.innerHTML = '';
    if (!idea || !idea.photoIds.length) return;
    const pics = await ed.refIdeaPictures(idea.photoIds.slice(0, 3));
    if (shown !== idea) return; // Another was tapped while these were read
    box.innerHTML = idea.photoIds.slice(0, 3).map(id => pics.get(id)).filter(Boolean)
      .map(src => `<img src="${src}" alt="" />`).join('');
  }

  // Tried it, or once tapped (or its shot checked), the line saying it's kept.
  function syncTried() {
    const s = shoot();
    const tried = !!shown && !!s && ed.ideasTried(s).some(t => t.id === shown.id);
    $('shootModeIdeaTriedBtn').hidden = !shown || tried;
    $('shootModeIdeaSaved').hidden = !shown || !tried;
  }

  async function openCard() {
    // A focused shot would keep the keyboard up over the card (as Wild card).
    const focused = document.activeElement;
    if (focused && focused !== document.body && typeof focused.blur === 'function') focused.blur();
    ideas = inOrder(await ed.refIdeas(), shoot());
    overlay.hidden = false;
    await draw(ideas[0] || null);
  }

  const close = () => { overlay.hidden = true; };

  $('shootModeIdeaBtn').addEventListener('click', () => { openCard().catch(console.error); });
  $('shootModeIdeaAnotherBtn').addEventListener('click', () => {
    draw(ed.nextIdea(ideas, shown && shown.id)).catch(console.error);
  });
  $('shootModeIdeaCloseBtn').addEventListener('click', close);
  $('shootModeIdeaOkBtn').addEventListener('click', close);
  $('shootModeIdeaTriedBtn').addEventListener('click', () => {
    const s = shoot();
    if (!s || !shown) return;
    ed.markIdeaTried(s.id, shown);
    syncTried();
  });
};
