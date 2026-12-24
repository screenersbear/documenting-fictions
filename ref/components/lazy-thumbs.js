// The references' small pictures, read only while they're on screen: there can
// be thousands, too many to hold at once on a phone. A page draws such a
// picture with a stand-in address (thumbUrl, data/library.js); this watches
// for those, puts the real picture in as it comes into view, and takes it out
// again once it's scrolled away.
import { waitingId, waitingUrl, heldThumb, loadThumbs, dropThumbs } from '../data/library.js';

const MOST = 400; // pictures held before ones no longer on the page are let go
const ids = new WeakMap(); // img -> the reference it shows
const near = new Set(); // imgs in view, or nearly
let queued = false;

// In a moment, together: every picture in view that isn't there yet.
function fill() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(async () => {
    queued = false;
    for (const img of near) if (!img.isConnected) { near.delete(img); io.unobserve(img); }
    const waiting = [...near].filter((img) => waitingId(img.src));
    if (!waiting.length) return;
    const urls = await loadThumbs(waiting.map((img) => ids.get(img))).catch(() => new Map());
    for (const img of waiting) {
      const url = urls.get(ids.get(img));
      if (url && near.has(img) && waitingId(img.src)) img.src = url;
    }
    dropThumbs(MOST, new Set([...document.images].map((img) => img.src)));
  });
}
const io = new IntersectionObserver((entries) => {
  for (const { target: img, isIntersecting } of entries) {
    if (isIntersecting) near.add(img);
    else {
      near.delete(img);
      if (img.isConnected && img.src.startsWith('blob:') && ids.has(img)) img.src = waitingUrl(ids.get(img));
    }
  }
  fill();
}, { rootMargin: '600px', scrollMargin: '600px' });

function watch(img) {
  const id = waitingId(img.src);
  if (!id || ids.get(img) === id) return;
  ids.set(img, id);
  const held = heldThumb(id);
  if (held) img.src = held; // before it's drawn, so a page drawn again doesn't blink
  io.unobserve(img);
  io.observe(img);
}
new MutationObserver((changes) => {
  for (const c of changes) {
    if (c.type === 'attributes') { if (c.target.tagName === 'IMG') watch(c.target); continue; }
    for (const n of c.addedNodes) {
      if (n.tagName === 'IMG') watch(n);
      else if (n.querySelectorAll) n.querySelectorAll('img').forEach(watch);
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
document.querySelectorAll('img').forEach(watch);
window.addEventListener('ref-pictures', fill); // more came in from the sync repository
