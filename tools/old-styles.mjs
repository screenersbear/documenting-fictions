// Writes a notebook's stylesheet (after lightningcss) the way Safari 12 can use it, and lists what its old copy's
// fixes (tools/old-fixes.js) have to do in code: { css, fixes: { aspect, touch, has, containers } }. The steps are in
// tools/old-css.mjs; tools/old-copy.mjs runs this for each notebook.
import { parse, print, oldSelectors, declarations, expandInset, plainViewport, plainContainer, isContainer, flexGap, aspectOf, touchOf } from './old-css.mjs';

const KEYFRAMES = /^@(?:-webkit-)?keyframes\b/i;
const MEDIA = /^@media\s+/i;

// One rule's declarations, written the old way.
export function oldBody(body) {
  return declarations(body).flatMap(([name, value]) => {
    if (name === 'inset') return expandInset(value) || [[name, value]];
    return [[name, plainContainer(plainViewport(value))]];
  }).map(([n, v]) => `${n}:${v}`).join(';');
}

// The stylesheet's blocks, walked: rules are rewritten in place, and what the fixes need is gathered. around: the
// groups (@media, @supports) the blocks sit in, outermost first.
function walk(blocks, around, found) {
  const out = [];
  for (const b of blocks) {
    if (b.raw) { out.push(b); continue; }
    if (b.children) {
      if (KEYFRAMES.test(b.prelude)) { out.push(b); continue; }
      out.push({ prelude: b.prelude, children: walk(b.children, [...around, b.prelude], found) });
      continue;
    }
    if (b.prelude.startsWith('@')) { out.push(b); continue; }
    const selector = oldSelectors(b.prelude, found.has);
    const decls = declarations(b.body);
    const media = around.filter((p) => MEDIA.test(p)).map((p) => p.replace(MEDIA, '').trim());
    const gap = flexGap(decls);
    if (gap) found.gaps.push({ around, selector: selector.split(',').map((s) => `${s} > * + *`).join(','), body: `margin-${gap.side}:${gap.size}` });
    const ratio = aspectOf(decls);
    if (ratio) found.aspect.push([selector, ratio, media.length ? media.join(' and ') : null]);
    const touch = touchOf(decls);
    if (touch) found.touch.push([selector, touch]);
    if (isContainer(decls)) found.containers.push(selector);
    out.push({ prelude: selector, body: oldBody(b.body) });
  }
  return out;
}

// The margins that stand in for flex gaps go first in the stylesheet, so an item's own margin (margin-left: auto,
// say) written later still wins, as it does beside a real gap. They only count where inset doesn't, which came in
// the same Safari (14.1) as flex gaps, so a Safari with real gaps never gets both.
export const NO_FLEX_GAP = '@supports not (inset:0)';
function gapBlocks(gaps) {
  return gaps.map(({ around, selector, body }) => [NO_FLEX_GAP, ...around].reduceRight((inner, prelude) => ({ prelude, children: [inner] }), { prelude: selector, body }));
}

export function oldStyles(css) {
  const found = { gaps: [], aspect: [], touch: [], has: [], containers: [] };
  const blocks = walk(parse(css), [], found);
  const charset = blocks.filter((b) => b.raw && /^@charset/i.test(b.raw));
  const rest = blocks.filter((b) => !charset.includes(b));
  return {
    css: `${print([...charset, ...gapBlocks(found.gaps), ...rest])}\n`,
    fixes: { aspect: found.aspect, touch: found.touch, has: found.has, containers: found.containers },
  };
}
