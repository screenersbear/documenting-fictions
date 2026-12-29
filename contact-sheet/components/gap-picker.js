// "Space between photos": None, Thin, Wide. Used above the New layout guide's
// templates and the editor's grids (data/gaps.js keeps the pick).
import { GAPS } from '../data/gaps.js';

export function gapPickerHtml(picked) {
  const one = (g) => `<button type="button" role="radio" aria-checked="${g.key === picked}"${g.key === picked ? ' class="on"' : ''} data-gap="${g.key}">${g.name}</button>`;
  return `<div class="gap-pick"><span class="field-label">Space between photos</span><div class="opt-seg" role="radiogroup" aria-label="Space between photos">${GAPS.map(one).join('')}</div></div>`;
}

// The class a grid's box wears in a small drawing, where a thin gap would be
// under a pixel: Thin draws a fine line, None shades neighbours apart.
export const gapClass = (gap, n) => (gap === 'none' ? ` gap-none tint-${n % 3}` : gap === 'thin' ? ' gap-thin' : '');
