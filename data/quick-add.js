// data/quick-add.js: Met someone new, from the pencil sheet (Starky, 18 Dec).
// A name (and a photo, a handle, what they do) is enough: they go in Rounds,
// through an ask Rounds takes when it next opens (rounds/data/asks.js, 'add').
// Switch on Set up a shoot and a shoot waits in The Eye too, an Idea for now,
// on the day picked, with them on it as talent, so the two are linked by
// who's on it. Only words and objects here; pages/shelf-quick-add.js saves.
(function () {
  'use strict';
  const ROLES = ['Model', 'Actor', 'Makeup', 'Hair', 'Styling', 'Photographer'];
  const WHOSE = { commissioned: 'Commissioned', collab: 'Collab', personal: 'Personal' };
  // A kind for The Eye's shoot, from whose it is (it asks for the rest later).
  const KIND = { commissioned: 'commercial', collab: 'test_shoot', personal: 'other' };
  const text = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const firstName = (name) => text(name).split(' ')[0] || '';
  const cleanHandle = (h) => text(h).replace(/^@+/, '').replace(/\s/g, '');
  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

  // What they do: the chips picked, in the chips' order, then your own words.
  function rolesOf(picked, ownWords) {
    const on = new Set((Array.isArray(picked) ? picked : []).map(text));
    const own = text(ownWords);
    const out = ROLES.filter((r) => on.has(r));
    if (own && !out.some((r) => r.toLowerCase() === own.toLowerCase())) out.push(own);
    return out;
  }
  // Can it be saved? A name is all it needs.
  const ready = (card) => !!text(card && card.name);

  // The ask for Rounds.
  function askFor(card, personId, today) {
    return { do: 'add', personId, name: text(card.name), handle: cleanHandle(card.handle), roles: rolesOf(card.roles, card.ownWords), met: today };
  }

  // The shoot for The Eye: an Idea on its day, them on it as talent. The Eye
  // fills in the rest of a shoot the next time it opens (data/migrate.js).
  function shootFor(card, { id, talentId, date, whose }) {
    const name = text(card.name);
    const handle = cleanHandle(card.handle);
    const w = Object.prototype.hasOwnProperty.call(WHOSE, whose) ? whose : 'collab';
    return {
      id,
      title: `Shoot with ${firstName(name)}`,
      date: isDay(date) ? date : '',
      status: 'prospect',
      whose: w,
      category: KIND[w],
      talents: [{ id: talentId, name, socialHandles: handle ? [{ platform: 'instagram', handle }] : [], photo: '', role: rolesOf(card.roles, card.ownWords).join(', ') }],
    };
  }

  // The Eye's saved things with the shoot added (a fresh start if none yet).
  function withShoot(state, shoot) {
    const s = state && typeof state === 'object' && !Array.isArray(state) ? state : {};
    return { ...s, shoots: [...(Array.isArray(s.shoots) ? s.shoots : []), shoot] };
  }

  // What the toast says once it's saved.
  function savedWords(card, withAShoot) {
    const first = firstName(card.name);
    const who = first ? `${first}'s` : "They're";
    return withAShoot ? `${who} in Rounds. The shoot waits in The Eye.` : `${who} in Rounds.`;
  }

  window.DFQuickAdd = { ROLES, WHOSE, KIND, rolesOf, ready, askFor, shootFor, withShoot, savedWords, firstName };
})();
