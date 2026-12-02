// New profile photo? (Starky, 2 Dec: "when you add final images, ask after
// tagging them, just once, if they want to update that person's profile
// picture with one of the new shots"). Who to ask about, the photo going on
// every copy of that person, and the sheet's words. Shoots in, shoots out
// (no page, no saved data), so it's unit tested
// (tests/unit/the-eye/profile-photos.test.mjs); the sheet is
// pages/shoot/profile-photos.js.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addProfilePhotos = function addProfilePhotos(ed) {
  // The same cleaning the finals' tags get (components/finals-tags.js), so a
  // person's tag and their name match however they were typed.
  const key = v => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 40).toLowerCase() : '');

  // The shoot's people to ask about: [{ id, name, photo }], each name once.
  // tagsOn is what the finals were tagged with when they went to Ref; a
  // person whose tag was taken off isn't asked about. null: everyone.
  function peopleToAsk(talents, tagsOn) {
    const on = Array.isArray(tagsOn) ? new Set(tagsOn.map(key)) : null;
    const seen = new Set();
    const out = [];
    (Array.isArray(talents) ? talents : []).forEach((t) => {
      const k = t && t.id ? key(t.name) : '';
      if (!k || seen.has(k) || (on && !on.has(k))) return;
      seen.add(k);
      out.push({ id: t.id, name: t.name.trim(), photo: t.photo || '' });
    });
    return out;
  }

  // { shoots, keys }: the person (talentId on shootId) with the new photo on
  // every shoot they're on, matched by name the way the talent popup's Save
  // does; keys are the { shootId, talentId } changed, for their stored photo.
  // Nothing changes without the person or a photo.
  function withPersonPhoto(shoots, shootId, talentId, photo) {
    const list = Array.isArray(shoots) ? shoots : [];
    const home = list.find(s => s && s.id === shootId);
    const person = home && (home.talents || []).find(t => t && t.id === talentId);
    const k = person ? key(person.name) : '';
    if (!k || typeof photo !== 'string' || !photo) return { shoots: list, keys: [] };
    const keys = [];
    const out = list.map((s) => {
      if (!s || !Array.isArray(s.talents) || !s.talents.some(t => t && t.id && key(t.name) === k)) return s;
      return { ...s, talents: s.talents.map((t) => {
        if (!t || !t.id || key(t.name) !== k) return t;
        keys.push({ shootId: s.id, talentId: t.id });
        return { ...t, photo };
      }) };
    });
    return { shoots: out, keys };
  }

  // "Tap a new final to use as June Park's photo."
  const profileLine = name => `Tap a new final to use as ${name}'s photo.`;
  // The foot's button: NOT NOW until a photo has gone on, then DONE.
  const profileDoneWords = n => (n ? 'Done' : 'Not now');
  Object.assign(ed, { peopleToAsk, withPersonPhoto, profileLine, profileDoneWords }); // after the consts above
};
