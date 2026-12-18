// The Eye's own data, read from where it keeps it: its shoots in
// localStorage, how it names a shoot, and a shoot's elevator pitch.
(function () {
  'use strict';
  const parts = window.DFDataParts;
  const { hasText, store } = parts;

  // ---------- The Eye's own data, read from where it keeps it ----------
  const EYE_STATE = 'dailies_state_v1';
  function eyeState() {
    const raw = store.get(EYE_STATE);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  const eyeShootName = (s, mode) => {
    const t = (s.talents || []).find((x) => hasText(x.name));
    const talent = t ? t.name : '';
    return mode === 'title' ? (s.title || talent || 'Untitled shoot') : (talent || s.title || 'Untitled shoot');
  };

  // A shoot's elevator pitch on one line ('' for none). It's written only on
  // the shoot's page in The Eye; the mood board, Shoot mode and the layout
  // show it read only (Starky, 18 Dec).
  const eyePitch = (s) => (s && typeof s.elevatorPitch === 'string' ? s.elevatorPitch.replace(/\s+/g, ' ').trim() : '');
  // The pitch to show for a few shoots (a board on more than one): the
  // shoot it was opened from when that one has a pitch, else the latest
  // dated of the rest that has one ('' for none).
  function eyePitchOf(ids, first) {
    const st = eyeState();
    const shoots = st && Array.isArray(st.shoots) ? st.shoots.filter((s) => s && eyePitch(s)) : [];
    const lead = shoots.find((s) => s.id === first);
    if (lead) return eyePitch(lead);
    const wanted = new Set(ids || []);
    const day = (s) => (typeof s.date === 'string' ? s.date : '');
    const best = shoots.filter((s) => wanted.has(s.id)).sort((a, b) => day(b).localeCompare(day(a)))[0];
    return best ? eyePitch(best) : '';
  }

  Object.assign(parts, { eyeState, eyeShootName, eyePitch, eyePitchOf });
})();
