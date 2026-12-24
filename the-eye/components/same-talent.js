// Is this talent the same person as that one? (Starky, 24 Dec: two people
// with one name were read as one, with the other's lessons and board.) The
// same Instagram or TikTok handle: the same person, however the name was
// typed. The same name: the same person too, unless each has a handle on the
// same platform and they differ. Talents in, yes or no out (no page, no saved
// data), so it's unit tested (tests/unit/the-eye/same-talent.test.mjs).
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addSameTalent = function addSameTalent(ed) {
  const PLATFORMS = ['instagram', 'tiktok'];
  const nameOf = t => (t && typeof t.name === 'string' ? t.name.trim().replace(/\s+/g, ' ').toLowerCase() : '');
  // A handle however it was typed: "@June", "june" or a link to the profile.
  const bare = v => (typeof v === 'string' ? v.trim().replace(/^(https?:\/\/)?(www\.)?(instagram|tiktok)\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, '').toLowerCase() : '');
  const handleOf = (t, platform) => {
    const list = t && Array.isArray(t.socialHandles) ? t.socialHandles : [];
    return bare((list.find(h => h && (h.platform || 'instagram') === platform && bare(h.handle)) || {}).handle);
  };

  // The same name, with no handle saying they're two people. What's changed
  // for a person everywhere (their name, handles, photo) goes by this.
  function sameNamed(a, b) {
    const name = nameOf(a);
    if (!name || name !== nameOf(b)) return false;
    const pairs = PLATFORMS.map(p => [handleOf(a, p), handleOf(b, p)]).filter(([x, y]) => x && y);
    return !pairs.length || pairs.some(([x, y]) => x === y);
  }
  function sameTalent(a, b) {
    return sameNamed(a, b) || PLATFORMS.some(p => !!handleOf(a, p) && handleOf(a, p) === handleOf(b, p));
  }
  // Every copy of a person among the talents given, to change them together.
  // With no handle to tell them by, and two people of that name there, only
  // the copies with no handle either: neither of those two is changed.
  function copiesOf(talents, who) {
    const found = talents.filter(t => sameNamed(t, who));
    const two = found.some(a => found.some(b => !sameNamed(a, b)));
    return two ? found.filter(t => PLATFORMS.every(p => !handleOf(t, p))) : found;
  }
  Object.assign(ed, { sameTalent, sameNamed, copiesOf }); // after the consts above
};
