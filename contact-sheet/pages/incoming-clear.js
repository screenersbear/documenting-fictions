// Clearing a hand-off off Incoming (Starky, 10 Dec). It asks first; a yes
// marks only the hand-off, so its posts stay in the list of layouts with
// their photos, and nothing placed in a layout changes.
import { confirmSheet } from '../components/dialogs.js';
import { esc } from '../components/util.js';
import { clearedLink, clearLine } from '../data/incoming.js';

// Asks, then clears hand-off `id`; resolves true once it's cleared.
export async function clearIncoming(id) {
  const D = window.DFData;
  if (!D || !D.getLink || !D.saveLink) return false;
  const link = await D.getLink(id);
  if (!link) return false;
  const name = String(link.title || '').trim() || 'this shoot';
  const yes = await confirmSheet({
    title: `Clear ${name}?`,
    message: esc(clearLine((link.postIds || []).length)),
    confirmLabel: 'Clear',
  });
  if (!yes) return false;
  const now = await D.getLink(id);
  if (!now) return false;
  await D.saveLink(clearedLink(now));
  return true;
}
