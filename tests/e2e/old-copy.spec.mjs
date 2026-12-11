// The copy for an older iPad (Starky's iPad mini 3 stops at iOS 12, Safari 12; tools/old-copy.mjs). ?old in the
// address makes any browser switch to it, as Safari 12 does by itself: every page opens from old/ with no errors,
// today's files from built/ never start, and the notebooks are drawn. Pictures of the copy at the iPad mini's size
// go in reports/ipad/ with the others.
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { cfg, watch } from './_helpers.mjs';

const NAMES = { '/': 'shelf', '/the-eye/': 'the-eye', '/ref/': 'ref', '/rounds/': 'rounds', '/contact-sheet/': 'layouts' };

for (const path of cfg.pages) {
  test(`${NAMES[path]} opens from its old copy`, async ({ browser, baseURL, browserName }) => {
    const ipad = browserName === 'chromium';
    const ctx = await browser.newContext({
      baseURL, serviceWorkers: 'block',
      ...(ipad ? { viewport: { width: 1024, height: 768 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
    });
    const page = await ctx.newPage();
    const problems = watch(page, new URL(baseURL).origin);
    const ran = [];
    page.on('response', (r) => { if (/\/(old|built)\/[\w.-]+\.(js|css)$/.test(r.url())) ran.push(new URL(r.url()).pathname); });
    await page.goto(`${path}?old`);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(800);

    expect(await page.evaluate(() => document.documentElement.classList.contains('df-old')), 'switched to the copy').toBe(true);
    expect(ran.some((u) => u.endsWith('/old/fixes.js')), 'loaded old/fixes.js').toBe(true);
    expect(ran.some((u) => u.endsWith('/old/app.js')), 'loaded old/app.js').toBe(true);
    expect(await page.evaluate(() => [...document.querySelectorAll('script[src*="built/"]')].filter((s) => /built\/[\w.-]+\.js$/.test(s.getAttribute('src')) && s.type !== 'df/old-copy-instead').length), "today's scripts never start").toBe(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')).filter((h) => h.startsWith('built/'))), "today's stylesheet swapped for the copy's").toEqual([]);
    expect(await page.locator('.df-old-note').count(), 'no note that the copy tripped').toBe(0);
    expect(problems).toEqual([]);
    // Drawn: something to read on the page, as in today's copy.
    expect((await page.evaluate(() => document.body.innerText)).trim().length).toBeGreaterThan(10);
    if (ipad) {
      mkdirSync('reports/ipad', { recursive: true });
      await page.screenshot({ path: `reports/ipad/${NAMES[path]}-old-copy-mini-landscape.png` });
    }
    await ctx.close();
  });
}
