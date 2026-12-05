// The Category row at the top of The details on a shoot's page: the kind of
// shoot in words, and a tap opens the picker right there (Starky, 5 Dec: it
// was hard to find once set, tucked in Basic info behind the talent card).
// Picking a kind sets the form's own Category, so everything that follows a
// change of kind (status steps, story boxes, video parts) still runs.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addCategoryRow = function addCategoryRow(ed) {
  Object.assign(ed, { categoryRowHtml });
  const CHEVRON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polyline points="9 5 16 12 9 19"/></svg>';
  const formSelect = () => document.getElementById('shootCategory');

  function categoryRowHtml(s) {
    const key = s.category || '';
    const words = key ? (ed.CATEGORY_LABELS[key] || key) : '';
    const options = [...formSelect().options].filter(o => o.value)
      .map(o => `<option value="${o.value}"${o.value === key ? ' selected' : ''}>${ed.escapeHtml(o.textContent)}</option>`).join('');
    return `<label class="detail-row detail-row-pick">
      <span class="detail-dot${words ? ' filled' : ''}" aria-hidden="true"></span>
      <span class="detail-words"><span class="detail-label">Category</span><span class="detail-sum">${ed.escapeHtml(words || 'Tap to pick')}</span></span>
      ${CHEVRON}
      <select class="detail-pick" id="shootFrontCategory" aria-label="Category">${key ? '' : '<option value="" selected disabled>Pick a category</option>'}${options}</select></label>`;
  }

  document.getElementById('shootDetailRows').addEventListener('change', (e) => {
    if (e.target.id !== 'shootFrontCategory') return;
    const select = formSelect();
    select.value = e.target.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    ed.saveShootNow();
    ed.drawShootFront();
  });
};
