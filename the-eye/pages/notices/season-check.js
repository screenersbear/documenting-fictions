// The season check-in sheet (Starky, 18 Dec), opened from the Today card or
// from Reflections: four short questions, each with what the season holds
// beside it (its lessons and which came back, the ideas tried and the ones
// from Ref still untried three months on, its finals to pick from, last
// season's stretch). Save puts it in Reflections as a Season check-in; Set
// aside takes it off the Today card and leaves it waiting in Reflections.
// The seasons and the entry are in components/season-check.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSeasonCheckSheet = function addSeasonCheckSheet(ed) {
  const overlay = document.getElementById('seasonCheckOverlay');
  const $ = id => document.getElementById(id);
  const esc = s => ed.escapeHtml(s);
  const BOXES = { lessons: 'seasonLessons', ideas: 'seasonIdeas', final: 'seasonFinal', stretch: 'seasonStretch' };
  const FINALS = 24; // finals to pick from, at most
  let now = null; // { season, pick: { shootId, index } | null }

  const factLine = (head, words) => `<p class="growth-fact"><span class="growth-fact-head">${esc(head)}</span>${esc(words)}</p>`;

  // A season by its key ('2026-09').
  const seasonByKey = key => ed.seasonOf(`${key}-15`);

  async function openSeasonCheck(key) {
    const season = seasonByKey(key);
    now = { season, pick: null };
    $('seasonCheckTitle').textContent = `${season.label} check-in`;
    Object.values(BOXES).forEach((id) => { $(id).value = ''; });
    $('seasonCheckAside').hidden = ed.promptAside(`season:${key}`);
    let ideas = [];
    try { ideas = await ed.refIdeas(); } catch (e) { ideas = []; }
    if (!now || now.season.key !== key) return;
    const f = ed.seasonFacts(season, ideas);
    $('seasonLessonFacts').innerHTML = f.lessons.length
      ? f.lessons.map(l => factLine(l.again ? `${l.name} · came back` : l.name, l.text)).join('')
      : '<p class="growth-none">No lessons written this season.</p>';
    $('seasonIdeaFacts').innerHTML = (f.tried.length
      ? f.tried.map(t => factLine(`${t.name} · ${t.shootName}`, t.how || 'Tried')).join('')
      : '<p class="growth-none">No ideas marked tried this season.</p>')
      + (f.waiting.length ? factLine('Still waiting in Ref, three months on', f.waiting.join(', ')) : '');
    $('seasonStretchFacts').innerHTML = f.lastStretch ? factLine('Last season you said', f.lastStretch) : '';
    overlay.hidden = false;
    drawFinals(f.shoots, key);
  }

  // The season's finals, newest shoot first, to tap the one most like you.
  async function drawFinals(shoots, key) {
    const box = $('seasonFinals');
    box.innerHTML = '';
    const tiles = [];
    for (const s of [...shoots].reverse()) {
      if (tiles.length >= FINALS) break;
      let images = [];
      try { images = await ed.idbGetImages(ed.finalImagesKey(s.id)); } catch (e) { images = []; }
      images.slice(0, FINALS - tiles.length).forEach((img, index) => {
        if (img && img.src) tiles.push({ shootId: s.id, index, src: img.src, name: ed.shootDisplayName(s) });
      });
    }
    if (!now || now.season.key !== key) return;
    box.innerHTML = tiles.length
      ? tiles.map(t => `<button type="button" class="growth-final" data-shoot="${esc(t.shootId)}" data-index="${t.index}" aria-pressed="false" aria-label="${esc(t.name)}"><img src="${esc(t.src)}" alt=""></button>`).join('')
      : '<p class="growth-none">No finals added this season.</p>';
  }

  function close() {
    overlay.hidden = true;
    now = null;
  }

  $('seasonFinals').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shoot]');
    if (!b || !now) return;
    const same = now.pick && now.pick.shootId === b.dataset.shoot && now.pick.index === Number(b.dataset.index);
    now.pick = same ? null : { shootId: b.dataset.shoot, index: Number(b.dataset.index) };
    $('seasonFinals').querySelectorAll('[data-shoot]').forEach((x) => { x.setAttribute('aria-pressed', String(x === b && !same)); });
  });

  $('seasonCheckSave').addEventListener('click', () => {
    if (!now) return;
    const answers = {};
    Object.entries(BOXES).forEach(([k, id]) => { answers[k] = $(id).value; });
    if (!Object.values(answers).some(ed.hasText) && !now.pick) { ed.showToast('Answer one of the questions first.'); return; }
    const entry = ed.seasonEntry(now.season, answers, now.pick);
    ed.state.journalEntries.push(entry);
    ed.bringPromptBack(`season:${now.season.key}`);
    ed.saveState();
    close();
    ed.renderAll();
    ed.showToast('Saved to Reflections.');
  });

  $('seasonCheckAside').addEventListener('click', () => {
    if (!now) return;
    ed.setPromptAside(`season:${now.season.key}`);
    close();
    ed.renderAll();
    ed.showToast("Set aside. It's waiting in Reflections whenever you want it.");
  });

  $('seasonCheckCloseBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  Object.assign(ed, { openSeasonCheck });
};
