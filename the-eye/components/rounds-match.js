// Who in Rounds a talent is (Starky, 6 Dec: "when you add someone to rounds
// and add a profile picture, if that person later becomes the talent for
// the shoot, the profile picture should already be their talent photo").
// Their Instagram handle first, else their name, however either was typed.
// People in, people out (no page, no saved data), so it's unit tested
// (tests/unit/the-eye/rounds-match.test.mjs); data/rounds-photos.js reads
// Rounds and its photos.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addRoundsMatch = function addRoundsMatch(ed) {
  Object.assign(ed, { roundsMatches });
  const nameKey = v => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').toLowerCase() : '');
  const handleKey = v => (typeof v === 'string' ? v.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, '').toLowerCase() : '');

  // The Rounds people who could be this talent, best first: those with the
  // same Instagram handle, then those with the same name (not one whose own
  // handle is another: a different person). Never anyone with
  // no id. talent: { name, socialHandles: [{ platform, handle }] }.
  function roundsMatches(people, talent) {
    const list = (Array.isArray(people) ? people : []).filter(p => p && typeof p.id === 'string' && p.id);
    if (!talent) return [];
    const name = nameKey(talent.name);
    const handles = (Array.isArray(talent.socialHandles) ? talent.socialHandles : [])
      .filter(h => h && (h.platform || 'instagram') === 'instagram').map(h => handleKey(h.handle)).filter(Boolean);
    const byHandle = handles.length ? list.filter(p => handles.includes(handleKey(p.instagram))) : [];
    const byName = name ? list.filter(p => nameKey(p.name) === name && !byHandle.includes(p) && !(handles.length && handleKey(p.instagram))) : [];
    return [...byHandle, ...byName];
  }
};
