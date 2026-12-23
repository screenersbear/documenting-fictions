// Ref's section bar on a phone: the same space between every name (Starky, 23 Dec: "the buttons on the bottom also
// don't seem equally spaced"). Four boxes of one width held names of very different lengths, so MOOD BOARDS sat 11px
// from INCOMING and TAGS 51px from IDEAS. The space is the same from the divider to the last edge too, and no mark
// moves when another section is picked and its name turns bold.
import { test, expect } from '@playwright/test';
import { cfg } from './_helpers.mjs';

test.skip(({ browserName }) => browserName !== 'chromium', 'one browser is enough for where the names sit');

for (const width of [320, 375, 390, 430]) {
  test(`Ref's sections are evenly spaced at ${width}px`, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript((saved) => {
      for (const [k, v] of Object.entries(saved)) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } }
    }, cfg.returningVisitor?.localStorage || {});
    const page = await ctx.newPage();
    const marks = [];
    for (const place of ['boards', 'incoming', 'folders', 'ideas']) {
      await page.goto(`/ref/#/${place}`);
      await expect(page.locator(`.sec[href="#/${place}"]`)).toHaveAttribute('aria-current', 'page');
      await page.evaluate(() => document.fonts.ready);
      const at = await page.evaluate(() => {
        const names = [...document.querySelectorAll('.nav-bar .sec span')].map((el) => {
          const words = document.createRange();
          words.selectNodeContents(el);
          const r = words.getBoundingClientRect();
          return [r.left, r.right];
        });
        const edges = [document.querySelector('.way-back-rule').getBoundingClientRect().right, ...names.flat(), innerWidth];
        const gaps = [];
        for (let i = 0; i < edges.length; i += 2) gaps.push(edges[i + 1] - edges[i]);
        return { gaps, marks: [...document.querySelectorAll('.nav-bar .sec svg')].map((el) => el.getBoundingClientRect().left) };
      });
      expect(at.gaps).toHaveLength(5);
      expect(Math.min(...at.gaps), 'the names never touch').toBeGreaterThan(6);
      expect(Math.max(...at.gaps) - Math.min(...at.gaps), `the gaps match: ${at.gaps.map(Math.round)}`).toBeLessThanOrEqual(6);
      marks.push(at.marks);
    }
    for (const m of marks) m.forEach((x, i) => expect(Math.abs(x - marks[0][i]), 'no mark moves').toBeLessThanOrEqual(0.5));
    await ctx.close();
  });
}
