// Run into this before? (Starky, 18 Dec), under a shoot's lessons once it's
// shot. Easy to ignore: a quiet line. Yes shows his last few lessons from
// other shoots to pick the one this echoes (or Skip); picked, it says which
// shoot it came back from, with Dig into it (pages/shoot/dig-sheet.js) and
// Undo. No word matching: he picks it himself. The echo is saved on the
// shoot straight away (shoot.lessonEcho); the lists are in
// components/lesson-echoes.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addLessonEcho = function addLessonEcho(ed) {
  const box = document.getElementById('lessonEcho');
  const lessons = document.getElementById('shootLessonsLearned');
  const esc = s => ed.escapeHtml(s);
  let picking = false;

  const openShoot = () => ed.state.shoots.find(s => s.id === ed.currentShootId) || null;

  function drawLessonEcho() {
    const s = openShoot();
    const recent = s ? ed.recentLessons(s) : [];
    const echo = ed.lessonEchoOf(s);
    box.hidden = !s || !ed.POST_CAPTURE_STATUSES.includes(s.status) || (!echo && (!ed.hasText(lessons.value) || !recent.length));
    if (box.hidden) { box.innerHTML = ''; picking = false; return; }
    if (echo) {
      const dug = ed.state.journalEntries.some(e => e.kind === 'pattern' && e.fromShootId === s.id);
      box.innerHTML = `<p class="lesson-echo-said">Came back from <b>${esc(ed.shootDisplayName(echo))}</b>.</p>
        <div class="lesson-echo-btns">${dug ? '' : '<button type="button" class="lesson-echo-dig" data-echo-dig>Dig into it</button>'}<button type="button" class="lesson-echo-quiet" data-echo-undo>Undo</button></div>`;
      return;
    }
    if (!picking) {
      box.innerHTML = '<button type="button" class="lesson-echo-ask" data-echo-ask>Run into this before?</button>';
      return;
    }
    box.innerHTML = `<p class="lesson-echo-said">Which lesson does it echo?</p>
      ${recent.map(l => `<button type="button" class="lesson-echo-pick" data-echo-pick="${esc(l.id)}"><span class="lesson-echo-name">${esc(l.name)}</span><span class="lesson-echo-text">${esc(l.text)}</span></button>`).join('')}
      <div class="lesson-echo-btns"><button type="button" class="lesson-echo-quiet" data-echo-skip>Skip</button></div>`;
  }

  function setEcho(id) {
    const s = openShoot();
    if (!s) return;
    if (id) s.lessonEcho = id; else delete s.lessonEcho;
    ed.saveState();
    picking = false;
    drawLessonEcho();
    ed.renderAll();
  }

  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-echo-ask]')) { picking = true; drawLessonEcho(); }
    else if (b.matches('[data-echo-skip]')) { picking = false; drawLessonEcho(); }
    else if (b.matches('[data-echo-pick]')) setEcho(b.dataset.echoPick);
    else if (b.matches('[data-echo-undo]')) setEcho(null);
    else if (b.matches('[data-echo-dig]')) ed.openDigSheet(ed.currentShootId);
  });
  lessons.addEventListener('input', () => { if (!picking) drawLessonEcho(); });

  Object.assign(ed, { drawLessonEcho });
};
