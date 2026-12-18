// Hired for, drawn to (Starky, 18 Dec): a page on Stats that sets what
// people book you for beside what you make for yourself, by kind of shoot
// and by visual language, with one sentence over it like the other charts:
// "Most of what you're hired for is headshots. Most of what you make for
// yourself is surreal." Whose shoot it is: the shoot's own answer (whose:
// commissioned, collab or personal) where it has one, else whether its
// talent booked you, else what that kind of shoot usually is. Collabs count
// with what you make for yourself. Plain lists and words (no page), so it's
// unit tested (tests/unit/the-eye/hired-for.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addHiredFor = function addHiredFor(ed) {
  const WHOSE = ['commissioned', 'collab', 'personal'];
  const list = v => (Array.isArray(v) ? v : []);

  // 'commissioned', 'collab' or 'personal'.
  function shootWhose(s) {
    if (WHOSE.includes(s.whose)) return s.whose;
    const said = list(s.talents).filter(t => t && typeof t.bookedMe === 'boolean');
    if (said.length) return said.some(t => t.bookedMe) ? 'commissioned' : 'personal';
    return ed.bookedByDefault(s.category) ? 'commissioned' : 'personal';
  }

  const sorted = counts => Object.entries(counts).map(([key, value]) => ({ key, value }))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));

  // One side's shoots in counts: { count, kinds: [{ key, label, plural,
  // value }], styles: [{ key, label, value }] }, most first.
  function side(shoots, vlId) {
    const kinds = {};
    const styles = {};
    shoots.forEach((s) => {
      const k = s.category || 'uncategorized';
      kinds[k] = (kinds[k] || 0) + 1;
      list(s.frameworkTags).forEach((t) => { if (t && t.frameworkId === vlId) styles[t.tag] = (styles[t.tag] || 0) + 1; });
    });
    return {
      count: shoots.length,
      kinds: sorted(kinds).map(d => ({ ...d, label: ed.CATEGORY_LABELS[d.key] || 'Uncategorized', plural: ed.CATEGORY_PLURAL_LABELS[d.key] || '' })),
      styles: sorted(styles).map(d => ({ ...d, label: d.key })),
    };
  }

  // The shoots split: { hired, drawn }. vlId: the Visual Language framework's id.
  function hiredForData(shoots, vlId) {
    const all = list(shoots);
    return {
      hired: side(all.filter(s => shootWhose(s) === 'commissioned'), vlId),
      drawn: side(all.filter(s => shootWhose(s) !== 'commissioned'), vlId),
    };
  }

  // The sentence over the page ('' when there's nothing to say yet).
  function hiredForSentence(data) {
    const kindWord = k => (k.plural || k.label).toLowerCase();
    const known = kinds => kinds.find(k => k.key !== 'uncategorized');
    const hired = known(data.hired.kinds);
    const drawnStyle = data.drawn.styles[0];
    const drawnKind = known(data.drawn.kinds);
    const out = [];
    if (hired) out.push(`Most of what you're hired for is ${kindWord(hired)}.`);
    if (drawnStyle) out.push(`Most of what you make for yourself is ${drawnStyle.label.toLowerCase()}.`);
    else if (drawnKind) out.push(`Most of what you make for yourself is ${kindWord(drawnKind)}.`);
    return out.join(' ');
  }

  Object.assign(ed, { shootWhose, hiredForData, hiredForSentence });
};
