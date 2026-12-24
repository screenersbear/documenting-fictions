// The way back to the notebooks sits level in every notebook's bar on a phone (Starky, 19 Dec: "the shelf button
// is ruined. it's misplaced, has a weird shape around it and seems darker than before"). Its looks lived in
// pending.css and went with the Pending list (PR 81), so the glyph fell back to a plain button: a grey pill, ink
// instead of the off grey, and in Ref and Rounds a row of its own above the sections, pushing their names off the
// foot of the screen. Here, at an iPhone's size: the glyph is the off grey with nothing behind it, beside the
// first section and every section's name is fully on screen.
import { test, expect } from '@playwright/test';
import { cfg } from './_helpers.mjs';

const NOTEBOOKS = [['Ref', '/ref/', '.nav-bar'], ['The Eye', '/the-eye/', '.tabbar'], ['Rounds', '/rounds/', '.nav-bar'], ['Layouts', '/contact-sheet/', '.cs-sections']];

test.skip(({ browserName }) => browserName !== 'chromium', 'one browser is enough for where the glyph sits');

for (const [name, path, bar] of NOTEBOOKS) {
  test(`${name}: the way back sits level in the bar, off grey, no pill`, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript((saved) => {
      for (const [k, v] of Object.entries(saved)) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } }
    }, cfg.returningVisitor?.localStorage || {});
    const page = await ctx.newPage();
    await page.goto(path);
    const glyph = page.locator(`${bar} .way-back`).first();
    await expect(glyph).toBeVisible();
    const look = await glyph.evaluate((el) => { const s = getComputedStyle(el); return { color: s.color, background: s.backgroundColor, radius: s.borderRadius }; });
    expect(look).toEqual({ color: 'rgb(154, 163, 168)', background: 'rgba(0, 0, 0, 0)', radius: '0px' });
    const g = await glyph.boundingBox();
    const b = await page.locator(bar).first().boundingBox();
    expect(g.y, 'the glyph starts at the top of the bar').toBeLessThanOrEqual(b.y + 12);
    const sections = page.locator(`${bar} :is(.sec, .tab)`);
    const n = await sections.count();
    if (n) {
      const first = await sections.first().boundingBox();
      expect(g.x + g.width, 'the glyph is left of the first section').toBeLessThanOrEqual(first.x + 1);
      expect(Math.abs(g.y - first.y), 'level with the first section').toBeLessThanOrEqual(8);
      for (let i = 0; i < n; i++) {
        const s = await sections.nth(i).boundingBox();
        expect(s.y + s.height, 'each section is fully on screen').toBeLessThanOrEqual(844);
      }
    }
    await ctx.close();
  });
}
