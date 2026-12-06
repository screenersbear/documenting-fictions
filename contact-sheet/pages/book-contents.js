// The home page (round 2, 01-home), in two sections (Starky, 6 Dec):
// LAYOUTS, the band, a slip when posts have come from The Eye
// (posts-slip.js), then every layout newest first (components/toc-row.js);
// the tip at the end. INCOMING, the band and the posts made from The Eye's
// finals (incoming.js). The section bar under them says which is showing.
import { listProjects } from '../data/db.js';
import { makePostsFromEye } from '../data/from-eye.js';
import { slipsHtml, wireSlips } from './posts-slip.js';
import { openPosts } from './posts.js';
import { incomingLinks, incomingHtml } from './incoming.js';
import { bandHtml, PLUS } from '../components/band.js';
import { tocRowHtml } from '../components/toc-row.js';
import { markSection } from '../components/section-bar.js';
import { sectionOfHash } from '../components/sections.js';
import { isIOS, isStandalone } from '../components/util.js';
import { TIP_KEY, TIP } from './book-sizes.js';

export function addContents(ed) {
  Object.assign(ed, { drawPages, releaseThumbs, drawToc });
  ed.slips = '';
  ed.slipUrls = [];
  ed.incoming = [];
  ed.section = 'layouts';
  wireSlips(ed.leftEl, () => drawToc(), openPosts);
  // Every layout on one page that scrolls; the tip at the end.
  function pageHtml() {
    if (ed.section === 'incoming') return `
      ${bandHtml({ title: 'Layouts', place: 'Incoming' })}
      ${incomingHtml(ed.incoming, ed.chapters, ed.thumbs)}`;
    const rows = ed.chapters.map((p) => tocRowHtml(p, ed.thumbs.get(p.id))).join('');
    return `
      ${bandHtml({ title: 'Layouts', place: 'All layouts' })}
      ${ed.slips}
      <div class="list-head"><h2>Newest first <span>${ed.chapters.length}</span></h2><button type="button" class="list-act" data-toc="new">${PLUS}New layout</button></div>
      <div class="list-rule"></div>
      <div class="toc-list">${rows || '<p class="toc-empty">No layouts yet.</p>'}</div>
      ${ed.showTip ? TIP : ''}`;
  }

  function drawPages() {
    const was = ed.leftEl.dataset.section;
    ed.leftEl.innerHTML = pageHtml();
    ed.leftEl.dataset.section = ed.section;
    if (was && was !== ed.section) ed.leftEl.scrollTop = 0;
    markSection(ed.root, ed.section);
  }

  function releaseThumbs() {
    ed.thumbs.forEach((u) => URL.revokeObjectURL(u));
    ed.thumbs = new Map();
    ed.slipUrls.forEach((u) => URL.revokeObjectURL(u));
    ed.slipUrls = [];
  }

  // Finals waiting from The Eye are made into posts first (once), then drawn.
  let making = false;
  async function drawToc() {
    ed.section = sectionOfHash((location.hash || '#/').slice(1));
    const [projects, urls] = [await listProjects(), []];
    const slips = await slipsHtml(urls).catch(() => '');
    const incoming = await incomingLinks().catch(() => []);
    if (ed.destroyed) { urls.forEach((u) => URL.revokeObjectURL(u)); return; }
    releaseThumbs();
    ed.slips = slips;
    ed.slipUrls = urls;
    ed.incoming = incoming;
    ed.chapters = projects;
    ed.chapters.forEach((p) => p.thumb && ed.thumbs.set(p.id, URL.createObjectURL(p.thumb)));
    ed.showTip = (() => {
      if (!isIOS() || isStandalone()) return false;
      try {
        return localStorage.getItem(TIP_KEY) !== 'off';
      } catch {
        return true;
      }
    })();
    drawPages();
    if (!making) {
      making = true;
      makePostsFromEye().catch(() => 0).then((n) => { making = false; if (n && !ed.destroyed) drawToc(); });
    }
  }
}
