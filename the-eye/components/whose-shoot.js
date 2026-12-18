// Whose shoot is it? (Starky, 18 Dec: it takes the place of the talent's
// Booked me). Each shoot is Commissioned (someone hired you), Collab (made
// together, nobody paid) or Personal (your own). It feeds growth, not sales:
// what you're hired for beside what you make for yourself. A shoot saved
// before it reads as Commissioned when a talent was marked Booked me, and
// otherwise as its kind of shoot usually is.
// (Loaded before app.js, which runs it in its turn.)
window.EyeParts = window.EyeParts || {};
window.EyeParts.addWhoseShoot = function addWhoseShoot(ed) {
  const WHOSE_LABELS = { commissioned: 'Commissioned', collab: 'Collab', personal: 'Personal' };
  const WHOSE_KEYS = Object.keys(WHOSE_LABELS);
  // Kinds someone usually hires you for start as Commissioned; kinds made
  // together for the pictures (a test, an editorial) as Collab; the rest Personal.
  const COMMISSIONED_KINDS = ['headshot', 'branding', 'publicity', 'family', 'maternity', 'engagement', 'wedding', 'commercial', 'content_shoot', 'event'];
  const COLLAB_KINDS = ['test_shoot', 'editorial', 'portfolio_building'];
  Object.assign(ed, { WHOSE_LABELS, WHOSE_KEYS, isWhose, whoseByKind, whoseOf });

  function isWhose(key) { return WHOSE_KEYS.includes(key); }
  // What a new shoot of this kind starts as.
  function whoseByKind(category) {
    if (COMMISSIONED_KINDS.includes(category)) return 'commissioned';
    return COLLAB_KINDS.includes(category) ? 'collab' : 'personal';
  }
  // A shoot's answer: its own, else from an old Booked me, else from its kind.
  function whoseOf(shoot) {
    const s = shoot || {};
    if (isWhose(s.whose)) return s.whose;
    if ((s.talents || []).some(t => t && t.bookedMe === true)) return 'commissioned';
    return whoseByKind(s.category || '');
  }
};
