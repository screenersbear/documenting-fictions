// Waiting on you, at the top of Reflections (Starky, 18 Dec: "if you dismiss
// it at the time, to come back to them later"): season check-ins not yet
// answered (the past year's, set aside or missed) and lessons that came
// back with no Pattern yet, each with Answer. All, Season check-ins and
// Patterns show their own; the other filters show none.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addJournalWaiting = function addJournalWaiting(ed) {
  const box = document.getElementById('journalWaiting');
  const esc = s => ed.escapeHtml(s);

  const promptsWaitingCount = () => ed.seasonsOpen().length + ed.digsOpen().length;

  // Draws the list for a filter; true when it shows anything.
  function drawJournalWaiting(filter) {
    const seasons = ['all', 'checkins'].includes(filter) ? ed.seasonsOpen() : [];
    const digs = ['all', 'patterns'].includes(filter) ? ed.digsOpen() : [];
    const rows = [
      ...seasons.map(s => ({ act: 'season', id: s.key, head: `${s.label} check-in`, line: 'Four short questions about the season' })),
      ...digs.map(d => ({ act: 'dig', id: d.id, head: d.name, line: `A lesson that came back from ${d.echoName}` })),
    ];
    box.hidden = !rows.length;
    box.innerHTML = rows.length ? `<p class="journal-waiting-head">Waiting on you</p>${rows.map(r => `<div class="journal-waiting-row">
        <span class="journal-waiting-words"><span class="journal-waiting-name">${esc(r.head)}</span><span class="journal-waiting-line">${esc(r.line)}</span></span>
        <button type="button" class="journal-waiting-go" data-wait-act="${r.act}" data-wait-id="${esc(r.id)}">Answer</button>
      </div>`).join('')}` : '';
    return rows.length > 0;
  }

  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wait-act]');
    if (!b) return;
    if (b.dataset.waitAct === 'season') ed.openSeasonCheck(b.dataset.waitId);
    else ed.openDigSheet(b.dataset.waitId);
  });

  Object.assign(ed, { promptsWaitingCount, drawJournalWaiting });
};
