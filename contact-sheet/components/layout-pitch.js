// The shoot's elevator pitch on a layout made from its finals: one quiet
// line under the layout's name, read only (Starky, 18 Dec). It's written on
// the shoot's page in The Eye. The layout knows its shoot by the hand-off
// it came with (fromEye, in df-links). No line when there's no pitch, or
// the layout wasn't made from a shoot.
const D = () => window.DFData;

export async function showLayoutPitch(ed, p) {
  const d = D();
  if (!p.fromEye || !d || !d.getLink || !d.eyePitchOf) return;
  let words = '';
  try {
    const link = await d.getLink(p.fromEye);
    words = link ? d.eyePitchOf([], link.fromId) : '';
  } catch (e) { /* no line this time */ }
  if (!words || ed.destroyed) return;
  const line = document.createElement('p');
  line.className = 'ed-pitch';
  line.textContent = words;
  ed.nameEl.append(line);
  ed.nameEl.classList.add('has-pitch');
  ed.layout(); // the name row is taller now: keep it above the tray
}
