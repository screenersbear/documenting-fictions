// The shoot's elevator pitch on its mood board: one quiet line under the
// board's name, read only (Starky, 18 Dec). It's written on the shoot's page
// in The Eye. A board on more than one shoot shows the one it was opened
// from, else the latest one with a pitch (DFData.eyePitchOf). No line when
// there's no pitch, or when Ref runs on its own and can't see The Eye.
const D = () => window.DFData;

export async function showBoardPitch(el, boardId, openedFrom) {
  el.hidden = true;
  const d = D();
  if (!d || !d.eyePitchOf || !d.linksWhere) return;
  try {
    const links = await d.linksWhere({ fromApp: 'ref', fromId: boardId, toApp: 'the-eye', type: 'moodboard' });
    el.textContent = d.eyePitchOf(links.map((l) => l.toId), openedFrom);
  } catch (e) {
    el.textContent = '';
  }
  el.hidden = !el.textContent;
}
