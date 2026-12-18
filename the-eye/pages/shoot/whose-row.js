// The Whose shoot is it? row on a shoot's page, under Category (Starky, 18 Dec):
// Commissioned, Collab or Personal, picked right there like Category. It sets
// the form's own hidden choice, which the shoot saves (components/whose-shoot.js).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addWhoseRow = function addWhoseRow(ed) {
  Object.assign(ed, { whoseRowHtml });
  const CHEVRON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polyline points="9 5 16 12 9 19"/></svg>';
  const formSelect = () => document.getElementById('shootWhose');

  function whoseRowHtml(s) {
    const key = ed.whoseOf(s);
    const options = ed.WHOSE_KEYS.map(k => `<option value="${k}"${k === key ? ' selected' : ''}>${ed.WHOSE_LABELS[k]}</option>`).join('');
    return `<label class="detail-row detail-row-pick">
      <span class="detail-dot filled" aria-hidden="true"></span>
      <span class="detail-words"><span class="detail-label">Whose shoot is it?</span><span class="detail-sum">${ed.WHOSE_LABELS[key]}</span></span>
      ${CHEVRON}
      <select class="detail-pick" id="shootFrontWhose" aria-label="Whose shoot is it?">${options}</select></label>`;
  }

  document.getElementById('shootDetailRows').addEventListener('change', (e) => {
    if (e.target.id !== 'shootFrontWhose') return;
    formSelect().value = e.target.value;
    ed.saveShootNow();
    ed.drawShootFront();
  });
};
