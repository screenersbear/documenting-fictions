// Layouts: None, Thin or Wide space between a grid's photos, in the New
// layout guide for every size and in the editor's grids (Starky, 29 Dec:
// "templates for all sizes that have no gaps inbetween spaces or thinner ones").
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const boxes = (page) => page.evaluate(() => window.__editor.p.frames.map(({ x, y, w, h }) => [x, y, w, h]));

test('Layouts: every size offers grids with no gap, a thin one or a wide one', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  // A sheet ignores taps for its first 450ms (components/sheet.js).
  await page.waitForTimeout(500);
  const sizes = await page.locator('.size-card').count();
  expect(sizes).toBe(12);
  for (let n = 0; n < sizes; n++) {
    await page.locator('.size-card').nth(n).click();
    await page.locator('[data-next]').click();
    await expect(page.locator('.gap-pick [data-gap]')).toHaveText(['None', 'Thin', 'Wide']);
    await expect(page.locator('.gap-pick .on')).toHaveText('Thin');
    await expect(page.locator('.tpl-pick', { hasText: 'Grid of 4' })).toHaveCount(1);
    await page.locator('.page-foot [data-back]').click();
  }
  await page.locator('.size-card[aria-label="Feed post 4:5"]').click();
  await page.locator('[data-next]').click();
  await page.locator('.tpl-pick-btn', { hasText: 'Grid of 4' }).click();
  await page.locator('[data-gap="none"]').click();
  // The grid picked stays picked, now with no gap.
  await expect(page.locator('.tpl-pick.on .tpl-pick-name')).toHaveText('Grid of 4');
  await page.locator('[data-next]').click();
  await page.locator('[data-skip-title]').click();
  await page.locator('[data-later]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(4);
  expect(await boxes(page)).toEqual([[0, 0, 540, 675], [540, 0, 540, 675], [0, 675, 540, 675], [540, 675, 540, 675]]);

  // The editor's grids start on the gap picked last, and can change it.
  await page.locator('.ed-tools .tool', { hasText: 'Grid' }).click();
  await page.waitForTimeout(500);
  await expect(page.locator('.gap-pick .on')).toHaveText('None');
  await page.locator('[data-gap="thin"]').click();
  await expect(page.locator('.gap-pick .on')).toHaveText('Thin');
  await page.locator('.layout-opt', { hasText: 'Side by side' }).click();
  await expect(page.locator('.strip-frames .fr')).toHaveCount(2);
  expect(await boxes(page)).toEqual([[0, 0, 534, 1350], [546, 0, 534, 1350]]);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts: photos with no gap leave no pale line between them in an export or a preview', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  const pale = await page.evaluate(async () => {
    const { drawSlide } = await import('/contact-sheet/components/render.js');
    const { gridTemplates } = await import('/contact-sheet/data/story-templates.js');
    const { layoutFromTemplate } = await import('/contact-sheet/data/templates.js');
    const src = document.createElement('canvas');
    src.width = 300; src.height = 400;
    src.getContext('2d').fillRect(0, 0, 300, 400); // black
    const got = { photo: { width: 300, height: 400 }, src };
    const found = [];
    for (const [ratio, h] of [['3:4', 1440], ['5:7', 1512], ['a4', 1527], ['16:9', 608]]) {
      for (const t of gridTemplates(ratio, 'none')) {
        const p = layoutFromTemplate(t);
        p.frames.forEach((f) => (f.photoId = 'a'));
        for (const scale of [1, 1.5, 0.1389, 0.37]) {
          const c = document.createElement('canvas');
          c.width = Math.floor(1080 * scale); c.height = Math.floor(h * scale);
          const cx = c.getContext('2d');
          drawSlide(cx, p, 0, () => got, { scale });
          const d = cx.getImageData(0, 0, c.width, c.height).data;
          let most = 0;
          for (let i = 0; i < d.length; i += 4) most = Math.max(most, d[i]);
          if (most > 8) found.push([t.id, ratio, scale, most]);
        }
      }
    }
    return found;
  });
  expect(pale).toEqual([]);
  await ctx.close();
});
