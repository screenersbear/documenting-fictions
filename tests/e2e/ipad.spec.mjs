// On an iPad (Starky, 2026-12-10: "Can this app run well on my iPad as well and be made to load properly on there?
// Just like you did for the stickers app."). Every notebook, held either way round and in Split View, at the sizes
// of his iPad mini 3 and of a newer iPad: it opens with no errors, nothing spills off the side, and an iPad held
// whole gets the computer's layout (the section rail on the left) with a finger, while a narrow Split View keeps
// the phone's. Each check also saves a picture in reports/ipad/ (GitHub keeps them with the run).
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { cfg, watch } from './_helpers.mjs';

const SIZES = [
  ['mini-portrait', 768, 1024, true],
  ['mini-landscape', 1024, 768, true],
  ['air-portrait', 820, 1180, true],
  ['air-landscape', 1180, 820, true],
  ['split-view', 507, 1024, false],
];
const NAMES = { '/': 'shelf', '/the-eye/': 'the-eye', '/ref/': 'ref', '/rounds/': 'rounds', '/contact-sheet/': 'layouts' };
// The section bar of each notebook: on an iPad held whole it's the rail down the left.
const BAR = '.tabbar, .nav-bar:not([hidden]), .way-back-bar';

test.skip(({ browserName }) => browserName !== 'chromium', 'one browser is enough for the sizes (Chromium can be told it has a finger)');

async function ipadPage(browser, baseURL, path, width, height) {
  const ctx = await browser.newContext({ baseURL, viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.addInitScript((saved) => {
    for (const [k, v] of Object.entries(saved)) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } }
  }, cfg.returningVisitor?.localStorage || {});
  const page = await ctx.newPage();
  const problems = watch(page, new URL(baseURL).origin);
  await page.goto(path);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(800);
  return { ctx, page, problems };
}

for (const path of cfg.pages) {
  for (const [size, width, height, whole] of SIZES) {
    test(`${NAMES[path]} on an iPad (${size})`, async ({ browser, baseURL }) => {
      const { ctx, page, problems } = await ipadPage(browser, baseURL, path, width, height);
      mkdirSync('reports/ipad', { recursive: true });
      await page.screenshot({ path: `reports/ipad/${NAMES[path]}-${size}.png` });
      expect(problems).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, 'nothing spills off the side').toBeLessThanOrEqual(1);
      if (path !== '/') {
        const bar = await page.evaluate((sel) => {
          const el = [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().width > 0);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, width: r.width, height: r.height };
        }, BAR);
        expect(bar, 'the section bar shows').not.toBeNull();
        if (whole) expect(bar.width, 'held whole: the bar is the rail down the left').toBeLessThan(140);
        else expect(bar.width, 'in a narrow Split View: the phone bar across the foot').toBeGreaterThan(300);
      }
      await ctx.close();
    });
  }
}
