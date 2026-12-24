// Ref's section bar on a phone: every icon the same distance from the next, the shelf's glyph included (Starky, 23 Dec:
// "the buttons on the bottom also don't seem equally spaced", then, once the names' gaps matched but the icons'
// didn't, "i still see the bottom icons are unevenly spaced"). The first and last are as far from the screen's edges,
// the names never touch, and nothing moves when another section is picked and its name turns bold.
import { test, expect } from '@playwright/test';
import { cfg } from './_helpers.mjs';

test.skip(({ browserName }) => browserName !== 'chromium', 'one browser is enough for where the icons sit');

for (const width of [320, 360, 375, 390, 430]) {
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
        const middle = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
        return {
          marks: [...document.querySelectorAll('.nav-bar .way-back svg, .nav-bar .sec svg')].map(middle),
          between: names.slice(1).map((n, i) => n[0] - names[i][1]),
          end: names[names.length - 1][1],
          rule: middle(document.querySelector('.way-back-rule')),
          first: names[0][0],
        };
      });
      expect(at.marks).toHaveLength(5);
      const steps = at.marks.slice(1).map((x, i) => x - at.marks[i]);
      expect(Math.max(...steps) - Math.min(...steps), `the icons are evenly spaced: ${steps.map(Math.round)}`).toBeLessThanOrEqual(1);
      expect(Math.abs(at.marks[0] - (width - at.marks[4])), 'the same room at both ends').toBeLessThanOrEqual(1);
      expect(Math.min(...at.between), 'the names never touch').toBeGreaterThan(5);
      expect(at.end, 'the last name is on screen').toBeLessThanOrEqual(width - 4);
      expect(at.rule, 'the divider is clear of the glyph').toBeGreaterThan(at.marks[0] + 16);
      expect(at.rule, 'and of the first name').toBeLessThan(at.first - 4);
      marks.push(at.marks);
    }
    for (const m of marks) m.forEach((x, i) => expect(Math.abs(x - marks[0][i]), 'no mark moves').toBeLessThanOrEqual(0.5));
    await ctx.close();
  });
}
