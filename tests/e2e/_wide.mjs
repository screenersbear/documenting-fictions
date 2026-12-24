// Shared steps for the wide-window browser tests (wide-side-by-side.spec.mjs,
// wide-sample-parts.spec.mjs): a window the size of the drawing (1440 x 900,
// a mouse, no touch), the phone's size to compare with, and the list of a
// pane's parts in reading order: every word showing and every control, top
// to bottom (a column at a time on a wide window).
import { chromium, expect } from '@playwright/test';
import { cfg, watch } from './_helpers.mjs';

export const WIDE = { width: 1440, height: 900 };
export const PHONE = { width: 390, height: 844 };
// The styles' own test for "wide" (each notebook's desktop-*.css): at least 1100px with a mouse.
export const isWide = (page) => page.evaluate(() => matchMedia('(min-width: 1100px) and (hover: hover) and (pointer: fine)').matches);

// A new tab at the wide size, as someone who's been before. seeds: run on
// every load. The project's own browser where it can show the wide layout;
// a browser that reports no mouse (WebKit made to look like an iPhone has
// none to report) is swapped for Chromium, so the test still runs.
export async function widePage(browser, testInfo, path, seeds = []) {
  const u = testInfo.project.use;
  const open = async (b) => {
    const ctx = await b.newContext({ baseURL: u.baseURL, viewport: WIDE, hasTouch: false, isMobile: false });
    await ctx.addInitScript((saved) => {
      for (const [k, v] of Object.entries(saved)) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } }
    }, cfg.returningVisitor?.localStorage || {});
    for (const seed of seeds) await ctx.addInitScript(seed);
    const page = await ctx.newPage();
    const problems = watch(page, new URL(u.baseURL).origin);
    await page.goto(path);
    await page.waitForLoadState('networkidle').catch(() => {});
    return { ctx, page, problems };
  };
  let own = null;
  let got = await open(browser);
  if (!(await isWide(got.page))) {
    await got.ctx.close();
    own = await chromium.launch();
    got = await open(own);
  }
  testInfo.annotations.push({ type: 'engine', description: own ? 'chromium (this browser reports no mouse)' : browser.browserType().name() });
  return { ...got, close: async () => { await got.ctx.close(); if (own) await own.close(); } };
}

// A pane's parts, in order: each run of words showing, and each control with
// what it's called. Hidden things, and things scrolled out of sight inside
// their own scroller, still count: only what isn't drawn at all is left out.
export function parts(page, root) {
  return page.evaluate((sel) => {
    const top = document.querySelector(sel);
    if (!top) return null;
    const CONTROL = 'button, a[href], input, select, textarea, [role="button"], summary';
    const drawn = (el) => {
      // A box that only passes its children on (display: contents) has no size of its own.
      if (!el.getClientRects().length && getComputedStyle(el).display !== 'contents') return false;
      for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0') return false;
      }
      return true;
    };
    const clean = (t) => String(t || '').replace(/\s+/g, ' ').trim();
    // Words a stylesheet swaps in for the wide window (an empty box's hint).
    const words = (el) => {
      if (getComputedStyle(el).fontSize !== '0px') return null;
      const after = getComputedStyle(el, '::after').content;
      return after && after !== 'none' ? clean(after.replace(/^"|"$/g, '')) : '';
    };
    const out = [];
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = clean(node.textContent);
        if (t && drawn(node.parentElement)) out.push(t);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || !drawn(node)) return;
      const swapped = words(node);
      if (swapped !== null) { if (swapped) out.push(swapped); return; }
      if (node.matches(CONTROL)) {
        const name = clean(node.getAttribute('aria-label') || node.innerText || node.value || node.getAttribute('placeholder') || node.id || node.className);
        out.push(`[${node.tagName.toLowerCase()}] ${name}`);
        return;
      }
      node.childNodes.forEach(walk);
    };
    walk(top);
    return out;
  }, root);
}

// Where an element's own words start and end (a block beside a float keeps its box; its words move over).
export function wordsBox(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    return { x: Math.round(r.left), y: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) };
  }, selector);
}

// Where something sits: its box, rounded. A page that opens draws its cards
// more than once, and one caught in the middle of being swapped has no box:
// it's measured again, for up to 5 seconds. Something that never shows is null.
export async function box(page, selector) {
  let b = await page.locator(selector).first().boundingBox();
  for (const until = Date.now() + 5000; !b && Date.now() < until;) {
    await page.waitForTimeout(50);
    b = await page.locator(selector).first().boundingBox();
  }
  return b && { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.x + b.width), bottom: Math.round(b.y + b.height) };
}

// One of The Eye's sections, from the rail, once the slide has settled (it
// draws a copy of the page beside the one it's leaving until then).
export async function eyeSection(page, view) {
  await page.click(`.tabbar .tab[data-view="${view}"]`);
  await expect(page.locator('html')).toHaveAttribute('data-view', view);
  await expect(page.locator('#app .view[inert], .nb-turn-copy')).toHaveCount(0, { timeout: 5000 });
  await expect(page.locator(`#view-${view}`)).toBeVisible();
}
