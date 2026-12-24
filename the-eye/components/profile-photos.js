// New profile picture? (Starky, 2 Dec: "when you add final images, ask after
// tagging them, just once, if they want to update that person's profile
// picture with one of the new shots"; 23 Dec: one or several talent, all of
// them). Who to ask about, the photo going on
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

  // The shoot's people to ask about: [{ id, name, photo }], each person once.
  // Everyone, whatever the finals were tagged with: a batch may have left
  // someone's tag off, and not every final goes to Ref.
  function peopleToAsk(talents) {
    const seen = [];
    const out = [];
    (Array.isArray(talents) ? talents : []).forEach((t) => {
      const k = t && t.id ? key(t.name) : '';
      if (!k || seen.some(o => ed.sameNamed(o, t))) return;
      seen.push(t);
      out.push({ id: t.id, name: t.name.trim(), photo: t.photo || '' });
    });
    return out;
  }

  // { shoots, keys }: the person (talentId on shootId) with the new photo on
  // every shoot they're on, matched the way the talent popup's Save does
  // (components/same-talent.js); keys are the { shootId, talentId } changed, for their stored photo.
  // Nothing changes without the person or a photo.
  function withPersonPhoto(shoots, shootId, talentId, photo) {
    const list = Array.isArray(shoots) ? shoots : [];
    const home = list.find(s => s && s.id === shootId);
    const person = home && (home.talents || []).find(t => t && t.id === talentId);
    const k = person ? key(person.name) : '';
    if (!k || typeof photo !== 'string' || !photo) return { shoots: list, keys: [] };
    const keys = [];
    const copies = ed.copiesOf(list.flatMap(s => (s && Array.isArray(s.talents) ? s.talents.filter(t => t && t.id) : [])), person);
    const out = list.map((s) => {
      if (!s || !Array.isArray(s.talents) || !s.talents.some(t => copies.includes(t))) return s;
      return { ...s, talents: s.talents.map((t) => {
        if (!copies.includes(t)) return t;
        keys.push({ shootId: s.id, talentId: t.id });
        return { ...t, photo };
      }) };
    });
    return { shoots: out, keys };
  }

  // The question, in Starky's words, about the person picked.
  const profileLine = name => `Would you like to make one of the images the new profile picture for ${name}?`;
  // The foot's button: NOT NOW until a photo has gone on, then DONE.
  const profileDoneWords = n => (n ? 'Done' : 'Not now');
  Object.assign(ed, { peopleToAsk, withPersonPhoto, profileLine, profileDoneWords }); // after the consts above
};
