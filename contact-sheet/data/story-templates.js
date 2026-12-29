// The templates the New layout guide offers for a size. Every size gets the
// grids, with the space between photos picked there (data/gaps.js). Stories get their own
// set, story versions of the post layouts, and never a panorama: a Story is
// seen one at a time, so a photo can't carry on into the next one.
import { SLIDE_W, RATIOS } from './formats.js';
import { SLIDE_LAYOUTS, layoutRects } from './slide-layouts.js';
import { DEFAULT_GAP, gapOf } from './gaps.js';
import { changeRatio } from './slides.js';

const STORY = '9:16';
const BORDER = 60; // the same white border as the post template White border
const base = { background: '#ffffff', seamsOpen: false, borderWidth: 0, borderColor: '#ffffff', builtIn: true };

// The post grids that still work standing tall (Three across and the side by
// side ones would be thin strips in a Story).
export const STORY_GRIDS = ['two-stacked', 'three-stacked', 'big-top', 'grid-4', 'grid-6', 'centred'];
// Posts and prints that stand tall or square, and ones on their side.
export const TALL_GRIDS = ['two-stacked', 'side-by-side', 'three-stacked', 'three-across', 'big-top', 'big-left', 'grid-4', 'grid-6'];
export const FLAT_GRIDS = ['side-by-side', 'three-across', 'big-left', 'grid-4'];

// True when any box runs across the edge of a slide onto the next one.
export function hasPanorama(t) {
  return (t.frames || []).some((f) => Math.floor((f.x + 0.5) / SLIDE_W) !== Math.floor((f.x + f.w - 0.5) / SLIDE_W));
}

// The grids for a size, one slide each. None and Thin run to the slide's
// edges; Wide sits inside a white border as wide as its gaps.
export function gridTemplates(ratio, gapKey = DEFAULT_GAP) {
  const { story, h } = RATIOS[ratio];
  const keys = story ? STORY_GRIDS : h < SLIDE_W ? FLAT_GRIDS : TALL_GRIDS;
  const { key: gap, size } = gapOf(gapKey);
  const p = { ...base, ratio, slides: 1, padding: size === BORDER ? BORDER : 0 };
  return keys.map((key) => {
    const layout = SLIDE_LAYOUTS.find((l) => l.key === key);
    return { ...p, id: `${story ? 'story' : 'grid'}-${key}`, name: layout.name, gap, frames: layoutRects(p, 0, { ...layout, gap: size }) };
  });
}

// The Story set, made fresh each time (never saved, so never out of date).
export function storyTemplates(gapKey = DEFAULT_GAP) {
  const H = RATIOS[STORY].h;
  const one = { ...base, ratio: STORY };
  const full = (i) => ({ x: i * SLIDE_W, y: 0, w: SLIDE_W, h: H });
  const bordered = (i) => ({ x: i * SLIDE_W + BORDER, y: BORDER, w: SLIDE_W - 2 * BORDER, h: H - 2 * BORDER });
  return [
    { ...one, id: 'story-full', name: 'Full bleed', slides: 1, padding: 0, frames: [full(0)] },
    { ...one, id: 'story-series', name: 'Series of 3', slides: 3, padding: 0, frames: [0, 1, 2].map(full) },
    { ...one, id: 'story-white-border', name: 'White border', slides: 3, padding: BORDER, frames: [0, 1, 2].map(bordered) },
    ...gridTemplates(STORY, gapKey),
  ];
}

// What the Template step lists for `ratio`, each already in that size. Posts
// and prints: the grids, then the saved templates (not the old story starters). Stories: the
// Story set, then the ones you saved yourself that have no panorama.
export function templateChoices(saved, ratio, gapKey = DEFAULT_GAP) {
  const fit = (t) => (t.ratio === ratio ? t : changeRatio(t, ratio));
  const list = saved || [];
  if (!RATIOS[ratio].story) return [...gridTemplates(ratio, gapKey), ...list.filter((t) => t.starterKey !== 'story' && t.starterKey !== 'full-bleed').map(fit)];
  return [...storyTemplates(gapKey), ...list.filter((t) => !t.starter && !hasPanorama(t)).map(fit)];
}
