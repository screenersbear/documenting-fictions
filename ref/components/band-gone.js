// Whether a main section's band has scrolled out of sight: then the top of
// the screen keeps the band's foot (components/top-edge.js draws it).

/** True once the list is scrolled at least the band's height (px). False for anything that isn't a real measure. */
export function bandGone(scrollTop, bandHeight) {
  if (!Number.isFinite(scrollTop) || !Number.isFinite(bandHeight) || bandHeight <= 0) return false;
  return scrollTop >= bandHeight;
}
