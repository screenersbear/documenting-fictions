// Hired for, drawn to: the last page on Stats (Starky, 18 Dec). What people
// book you for beside what you make for yourself (collabs count there too),
// each side by kind of shoot and by visual language, with one sentence over
// it like the other charts. A row opens the shoots behind it, the same as
// any chart's. The split and the sentence are in components/hired-for.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addHiredForPage = function addHiredForPage(ed) {
  const esc = s => ed.escapeHtml(s);

  // { html, slices: null }, like the other pages.
  function hiredForPageHtml() {
    const vl = ed.state.frameworks.find(f => f.name === 'Visual Language');
    const vlId = vl ? vl.id : null;
    const shoots = ed.getStatsShoots();
    const data = ed.hiredForData(shoots, vlId);
    ed.statsSliceFilters.hiredFor = {};
    const head = ed.statsPageHead('Hired for, drawn to', ed.hiredForSentence(data));
    if (!data.hired.count && !data.drawn.count) {
      return { html: `<div class="stats-page" data-key="hiredFor">${head}<p class="empty-hint">Not enough data yet.</p></div>`, slices: null };
    }
    const hired = s => ed.shootWhose(s) === 'commissioned';
    const sideHtml = (name, title, sd, onSide) => {
      if (!sd.count) return `<div class="hired-side"><p class="hired-side-head">${esc(title)}</p><p class="empty-hint">None yet.</p></div>`;
      const rows = (group, items, test) => items.map((d) => {
        const key = `${name}:${group}:${d.key}`;
        ed.statsSliceFilters.hiredFor[key] = s => onSide(s) && test(s, d.key);
        return ed.statsLegendRow({ ...d, key, pct: Math.round((d.value / sd.count) * 100) }, '', '');
      }).join('');
      const styles = rows('style', sd.styles, (s, k) => (s.frameworkTags || []).some(t => t && t.frameworkId === vlId && t.tag === k));
      return `<div class="hired-side">
          <p class="hired-side-head">${esc(title)}<span class="hired-side-count">${sd.count} ${sd.count === 1 ? 'shoot' : 'shoots'}</span></p>
          <p class="hired-group">Kinds</p>
          <div class="stats-legend">${rows('kind', sd.kinds, (s, k) => (s.category || 'uncategorized') === k)}</div>
          ${styles ? `<p class="hired-group">Visual languages</p><div class="stats-legend">${styles}</div>` : ''}
        </div>`;
    };
    return {
      html: `<div class="stats-page stats-page-hired" data-key="hiredFor">${head}
          ${sideHtml('hired', 'Hired for', data.hired, hired)}
          ${sideHtml('drawn', 'Made for yourself', data.drawn, s => !hired(s))}
        </div>`,
      slices: null,
    };
  }

  Object.assign(ed, { hiredForPageHtml });
};
