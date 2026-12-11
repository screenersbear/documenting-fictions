// Layouts: the + under the slides adds one in a single tap (Starky, 11 Dec:
// "there needs to be an easy one button way to add a new slide"), and a
// photo can be zoomed out smaller than its box, leaving space around it
// ("zoom out enough where they can leave white space round the image").
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

async function newLayout(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.setViewportSize({ width: 390, height: 664 });
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await page.waitForTimeout(500);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(1);
  return { ctx, page, problems };
}

test('Layouts: one tap on + adds a slide after this one, with the same boxes, and goes to it', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  const plus = page.locator('.ed-under [data-act="add-slide"]');
  await expect(plus).toHaveAttribute('aria-label', 'Add a slide');
  await plus.click();
  // No sheet to pick from: the slide is just there.
  await expect(page.locator('.sheet-overlay')).toHaveCount(0);
  await expect(page.locator('.ed-line [data-where]')).toHaveText(/2 of 2/);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(2);
  await plus.click();
  await expect(page.locator('.ed-line [data-where]')).toHaveText(/3 of 3/);
  expect(await page.evaluate(() => window.__editor.p.slides)).toBe(3);
  // It's saved: undo takes it away again.
  await page.locator('.ed-tools [data-act="undo"]').click();
  expect(await page.evaluate(() => window.__editor.p.slides)).toBe(2);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts: + stops at the most slides a layout can have', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  const plus = page.locator('.ed-under [data-act="add-slide"]');
  for (let n = 1; n < 20; n++) await page.evaluate(() => window.__editor.addSlideNow());
  await expect(page.locator('.ed-line [data-where]')).toHaveText(/of 20/);
  await expect(plus).toBeDisabled();
  await page.evaluate(() => window.__editor.addSlideNow());
  expect(await page.evaluate(() => window.__editor.p.slides)).toBe(20);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts: a photo zooms out smaller than its box, leaving the background around it', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  // A square photo in the 3:4 box (WebKit can't keep photos in IndexedDB,
  // so it goes straight into the editor).
  await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 100; c.height = 100;
    c.getContext('2d').fillRect(0, 0, 100, 100);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
    const ed = window.__editor;
    ed.photos.sq = { id: 'sq', projectId: ed.p.id, name: 'sq.png', type: 'image/png', width: 100, height: 100, preview: blob, previewW: 100, previewH: 100, thumb: blob };
    ed.p.photoIds.push('sq');
    Object.assign(ed.p.frames[0], { photoId: 'sq', crop: { cx: 0.5, cy: 0.5, zoom: 1, rot: 0 } });
    ed.render();
  });
  await page.locator('.strip-frames .fr').first().click();
  await expect(page.locator('.sel')).toBeVisible();
  await page.locator('.ed-tools [data-act="adjust"]').click();
  const z = page.locator('[data-zoom]');
  await expect(z).toBeVisible();
  const out = await z.evaluate((el) => {
    el.value = el.min;
    el.dispatchEvent(new Event('input'));
    return { min: Number(el.min), zoom: window.__editor.p.frames[0].crop.zoom };
  });
  // Covering a 3:4 box with a square needs 4/3 of showing it whole; the
  // smallest is half of whole: 0.5 x 3/4.
  expect(out.min).toBeCloseTo(0.375, 3);
  expect(out.zoom).toBeCloseTo(0.375, 3);
  expect(problems).toEqual([]);
  await ctx.close();
});
