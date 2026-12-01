// The top of Mood boards and Tags once their band has scrolled away
// (Starky, 1 Dec: "Ref breaks at the top when you slide down"). The band
// scrolls with the page, but the strip behind the clock stays in the band's
// colour, so the list was cut off flat under it. Now the band's foot (its
// two steps, as on the compact band, DESIGN.md 9.3) fades in under the strip
// and the list slides under that, as it does under a page's own band.
import { bandGone } from './band-gone.js';

// view: where the section was just drawn.
export function watchTopEdge(view) {
  const screen = view.querySelector('.screen.has-band');
  const scroll = screen && screen.querySelector(':scope > .scroll');
  const band = scroll && scroll.querySelector('.band');
  if (!band) return;
  const edge = document.createElement('div');
  edge.className = 'band-edge';
  edge.setAttribute('aria-hidden', 'true');
  screen.append(edge);
  const check = () => screen.classList.toggle('band-gone', bandGone(scroll.scrollTop, band.offsetHeight));
  scroll.addEventListener('scroll', check, { passive: true });
  check();
}
