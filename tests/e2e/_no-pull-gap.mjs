// Pulling past an end never moves the page or a list (Starky, 29 Nov: on his
// iPhone, pulling down pulled the band away from the top and showed white
// behind it). Checked on whatever is on screen, so the button clicker
// (click-everything.spec.mjs) checks it on every screen, sheet and popup it
// reaches:
// - the page and every list that scrolls up and down hold still at their
//   ends (overscroll-behavior-y: none); a row that only scrolls sideways
//   says overflow-y: hidden, so it isn't one of them;
// - a pull down at the top of the screen, and up at its bottom, with what's
//   under the finger at that end, is held still (shared/data/edge-pull.js),
//   unless what's there takes its own touches or scrolls sideways.
// Gives the problems found, as lines of text.
export function pullGaps(page) {
  return page.evaluate(() => {
    const out = [];
    const cs = (el) => getComputedStyle(el);
    const name = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}` : '');
    const shown = (el) => { const b = el.getBoundingClientRect(); const s = cs(el); return b.width > 0 && b.height > 0 && s.display !== 'none' && s.visibility !== 'hidden'; };
    const scrollsY = (el) => /^(auto|scroll)$/.test(cs(el).overflowY);

    for (const el of [document.documentElement, document.body]) {
      if (cs(el).overscrollBehaviorY !== 'none') out.push(`${name(el)} can be pulled past its end (overscroll-behavior-y: ${cs(el).overscrollBehaviorY})`);
    }
    for (const el of document.body.querySelectorAll('*')) {
      if (scrollsY(el) && shown(el) && cs(el).overscrollBehaviorY !== 'none') out.push(`${name(el)} scrolls up and down but bounces at its ends (overscroll-behavior-y: ${cs(el).overscrollBehaviorY})`);
    }
    if (!window.DFEdgePull) { out.push('shared/data/edge-pull.js is not loaded'); return out; }

    // What a finger at (x, y) would be: the boxes that scroll up and down
    // around it, or null when the spot takes its own touches, scrolls
    // sideways or is a field.
    function around(el) {
      const lists = [];
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
        const s = cs(e);
        if (s.touchAction === 'none' || e.matches('input, textarea, select, [contenteditable]')) return null;
        if (/^(auto|scroll)$/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) return null;
        if (scrollsY(e)) lists.push(e);
      }
      return [...lists, document.scrollingElement];
    }
    const touch = (target, x, y) => { const t = { identifier: 1, target, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y, radiusX: 1, radiusY: 1, force: 1 }; const list = [t]; list.item = (i) => list[i] || null; return list; };
    const fire = (target, type, x, y, ended) => {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      const now = touch(target, x, y);
      Object.defineProperty(ev, 'touches', { value: ended ? Object.assign([], { item: () => null }) : now });
      Object.defineProperty(ev, 'targetTouches', { value: ended ? Object.assign([], { item: () => null }) : now });
      Object.defineProperty(ev, 'changedTouches', { value: now });
      target.dispatchEvent(ev);
      return ev.defaultPrevented;
    };
    // A short pull from the spot, toward `dy`, with every list around it at that end.
    function pull(y, dy, where) {
      const x = Math.round(innerWidth / 2);
      const el = document.elementFromPoint(x, y);
      const boxes = el && around(el);
      if (!boxes) return;
      const saved = boxes.map((b) => b && b.scrollTop);
      for (const b of boxes) if (b) b.scrollTop = dy > 0 ? 0 : b.scrollHeight;
      fire(el, 'touchstart', x, y);
      const held = fire(el, 'touchmove', x, y + dy);
      fire(el, 'touchend', x, y + dy, true);
      boxes.forEach((b, i) => { if (b) b.scrollTop = saved[i]; });
      if (!held) out.push(`a pull ${where} on ${name(el)} moves it (not held still)`);
    }
    pull(40, 12, 'down from the top');
    pull(innerHeight - 30, -12, 'up from the bottom');
    return out;
  });
}
