// Dig into it (Starky, 18 Dec): for a lesson that came back, opened from the
// Today card, the shoot's lessons or Reflections. Why it keeps happening;
// the other shoots of the same kind (picture, who, when) to tick where it
// came up; one thing to try next shoot. Save makes a Pattern in Reflections
// that links to those shoots (components/lesson-echoes.js); its try-next
// line shows in Shoot mode at the next shoot. Set aside leaves it waiting
// in Reflections.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addDigSheet = function addDigSheet(ed) {
  const overlay = document.getElementById('digSheetOverlay');
  const $ = id => document.getElementById(id);
  const esc = s => ed.escapeHtml(s);
  let now = null; // the shoot whose lesson came back

  // Who was on a shoot, in a few words.
  const who = s => (s.talents || []).map(t => t && t.name).filter(ed.hasText).map(n => n.trim()).slice(0, 2).join(', ');

  function openDigSheet(id) {
    const s = ed.state.shoots.find(x => x.id === id);
    const echo = ed.lessonEchoOf(s);
    if (!s || !echo) return;
    now = s;
    $('digLesson').innerHTML = `<p class="growth-fact"><span class="growth-fact-head">${esc(ed.shootDisplayName(s))}</span>${esc((s.lessonsLearned || '').trim())}</p>
      <p class="growth-fact"><span class="growth-fact-head">First came up at ${esc(ed.shootDisplayName(echo))}</span>${esc((echo.lessonsLearned || '').trim())}</p>`;
    $('digWhy').value = '';
    $('digTryNext').value = '';
    const others = ed.sameKindShoots(s).filter(x => x.id !== echo.id);
    $('digShootsHead').hidden = !others.length;
    $('digShoots').innerHTML = others.map(x => `<label class="dig-shoot">
        <input type="checkbox" value="${esc(x.id)}">
        <span class="dig-shoot-thumb">${ed.shootThumbHtml(x)}</span>
        <span class="dig-shoot-words"><span class="dig-shoot-name">${esc(ed.shootDisplayName(x))}</span><span class="dig-shoot-when">${esc([who(x), x.date ? ed.dayWords(x.date) : ''].filter(Boolean).join(' · '))}</span></span>
      </label>`).join('');
    $('digSheetAside').hidden = ed.promptAside(`dig:${id}`);
    overlay.hidden = false;
  }

  function close() {
    overlay.hidden = true;
    now = null;
  }

  $('digSheetSave').addEventListener('click', () => {
    if (!now) return;
    const why = $('digWhy').value;
    const tryNext = $('digTryNext').value;
    const shootIds = [...$('digShoots').querySelectorAll('input:checked')].map(i => i.value);
    if (!ed.hasText(why) && !ed.hasText(tryNext) && !shootIds.length) { ed.showToast('Answer one of the questions first.'); return; }
    ed.state.journalEntries.push(ed.patternEntry(now, { why, shootIds, tryNext }));
    ed.bringPromptBack(`dig:${now.id}`);
    ed.saveState();
    close();
    ed.renderAll();
    ed.showToast(ed.hasText(tryNext) ? 'Saved to Reflections. Your try-next shows in Shoot mode at your next shoot.' : 'Saved to Reflections.');
  });

  $('digSheetAside').addEventListener('click', () => {
    if (!now) return;
    ed.setPromptAside(`dig:${now.id}`);
    close();
    ed.renderAll();
    ed.showToast("Set aside. It's waiting in Reflections whenever you want it.");
  });

  $('digSheetCloseBtn').addEventListener('click', close);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  Object.assign(ed, { openDigSheet });
};
