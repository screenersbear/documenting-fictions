// A layout you're working on is left with its Back button, never by swiping
// (Starky, 24 Dec: "you should only be able to go back to the main layout
// screen from a layout you're working on by hitting the back button").
// A swipe from the edge (or two fingers on the Mac's trackpad) goes to an
// earlier page of the browser's history. Every page here gets a number, its
// place in that history, so one that already has a number was swiped to, and
// one without was opened by a button.
const PLACE = 'dfPlace';
const HOME = '#/contents';
const EDGE = 30; // px from the side of the screen where iOS starts its swipe
const CONTROLS = 'button, a, input, textarea, select, label, [data-tray]';

const isLayout = (hash) => hash.startsWith('#/edit/');

// Whether a finger landing at x would start iOS's swipe between pages: near
// a side, and not on something that needs the touch itself.
export function startsAtEdge(x, width, target) {
  if (x > EDGE && x < width - EDGE) return false;
  return !target.closest(CONTROLS);
}

// Watches win's history. moved() is asked each time the address changes, and
// says whether to draw the page it changed to.
export function stayInLayout(win) {
  const { history, location, document } = win;
  const place = () => (history.state || {})[PLACE];
  const numbered = (n) => ({ ...history.state, [PLACE]: n });
  let at = place();
  if (at === undefined) {
    at = 0;
    history.replaceState(numbered(at), '');
  }
  let inLayout = isLayout(location.hash);

  function moved() {
    const n = place();
    if (n === undefined) {
      at += 1;
      history.replaceState(numbered(at), '');
    } else if (n === at) {
      return false; // back in the layout a swipe tried to leave: still drawn
    } else if (inLayout) {
      history.go(at - n);
      return false;
    } else {
      at = n;
    }
    inLayout = isLayout(location.hash);
    return true;
  }

  // Opened straight at a layout (a person's page on the shelf), a swipe would
  // go to the shelf, so the home page is put behind it. On the first tap,
  // because Safari skips pages put there without one.
  document.addEventListener('click', () => {
    if (!inLayout || at !== 0) return;
    const { hash } = location;
    history.replaceState(numbered(0), '', HOME);
    at = 1;
    history.pushState(numbered(at), '', hash);
  }, true);

  // On the iPhone the swipe doesn't even start.
  document.addEventListener('touchstart', (e) => {
    if (inLayout && e.cancelable && e.touches.length === 1 && startsAtEdge(e.touches[0].clientX, win.innerWidth, e.target)) e.preventDefault();
  }, { passive: false });

  return { moved };
}
