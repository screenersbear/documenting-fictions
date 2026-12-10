// A final that shows an idea (Starky, 10 Dec: "a mark on finals that show an
// idea"): the idea's thought mark in the corner of its picture among the
// shoot's final images, and, in the picture viewer, a line over it naming
// the ideas it shows. Marking finals is pages/shoot/idea-flag.js and
// idea-examples.js; the names come from the shoot's tried ideas
// (components/idea-shots.js).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addIdeaFinalMark = function addIdeaFinalMark(ed) {
  Object.assign(ed, { finalIdeaMarkHtml, renderViewerIdeas });
  const SUFFIX = '__final';
  const MARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><circle cx="19.5" cy="19.5" r="2.5"/></svg>';
  const shootOf = id => ed.state.shoots.find(s => s.id === id);

  // The mark for one final of this shoot, or '' when it shows no idea.
  function finalIdeaMarkHtml(final, shoot) {
    if (!final || !Array.isArray(final.ideaIds) || !final.ideaIds.length) return '';
    const names = ed.ideaNamesOn(final, shoot);
    const label = names.length ? `Shows ${names.join(', ')}` : 'Shows an idea';
    return `<span class="final-idea-mark" role="img" aria-label="${ed.escapeHtml(label)}" title="${ed.escapeHtml(label)}">${MARK}</span>`;
  }

  // The viewer's line for the final it shows: "Shows Mirror on the floor".
  function renderViewerIdeas() {
    const line = document.getElementById('imageViewerIdeas');
    const key = typeof ed.viewerKey === 'string' && ed.viewerKey.endsWith(SUFFIX) ? ed.viewerKey : '';
    const final = key && ed.viewerImages[ed.viewerIndex];
    const names = final ? ed.ideaNamesOn(final, shootOf(key.slice(0, -SUFFIX.length))) : [];
    line.hidden = !names.length;
    line.innerHTML = names.length ? `${MARK}<span>Shows ${ed.escapeHtml(names.join(', '))}</span>` : '';
  }
};
