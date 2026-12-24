// Layouts (Starky, 24 Dec): a tap on the picked box lets go of it, and only
// the Back button leaves a layout, never a swipe through the history.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

async function newLayout(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await page.waitForTimeout(500);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-skip-title]').click();
  await page.locator('[data-later]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(1);
  await page.waitForTimeout(500);
  return { ctx, page, problems };
}

const putPhoto = (page) => page.evaluate(async () => {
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

for (const what of ['an empty box', 'a box with a photo']) {
  test(`Layouts: tapping ${what} again lets go of it; two quick taps still open the photos`, async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await newLayout(browser, testInfo);
    if (what !== 'an empty box') await putPhoto(page);
    const fr = page.locator('.strip-frames .fr').first();
    const sel = page.locator('[data-sel]');
    await fr.click();
    await expect(sel).toBeVisible();
    await page.waitForTimeout(500); // two taps, not a double-tap
    await fr.click();
    await expect(sel).toBeHidden();
    await expect(page.locator('.sheet-overlay')).toHaveCount(0);
    await page.waitForTimeout(500);
    await fr.click();
    await expect(sel).toBeVisible();
    await page.waitForTimeout(500);
    // An empty box opens the device's photos, one with a photo the swap sheet.
    const chooser = what === 'an empty box' ? page.waitForEvent('filechooser') : null;
    await fr.dblclick();
    if (chooser) await chooser;
    else await expect(page.locator('.sheet-overlay')).toHaveCount(1);
    await expect(sel).toBeVisible();
    expect(problems).toEqual([]);
    await ctx.close();
  });
}

test('Layouts: going back in the history stays in the layout, and the Back button leaves', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  await page.locator('.strip-frames .fr').first().click();
  await page.evaluate(() => { document.querySelector('[data-editor]').dataset.same = 'yes'; });
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => history.back());
    await page.waitForTimeout(300);
    await expect(page).toHaveURL(/#\/edit\//);
  }
  // The same screen all along, with the box still picked.
  await expect(page.locator('[data-editor][data-same="yes"] [data-sel]')).toBeVisible();
  // The tools show Back once no box is picked.
  await page.locator('.strip-frames .fr').first().click();
  await page.locator('[data-act="back"]').click();
  await expect(page).toHaveURL(/#\/contents$/);
  await expect(page.locator('[data-editor]')).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts: a layout opened straight from its address stays too', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  await page.evaluate(() => window.__editor.commit());
  const hash = await page.evaluate(() => location.hash);
  await page.waitForLoadState('networkidle'); // nothing left half-loaded behind
  await page.goto('about:blank');
  await page.goto(`/contact-sheet/?layout=${hash.split('/').pop()}`);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(1);
  await page.locator('.strip-frames .fr').first().click();
  await page.evaluate(() => history.back());
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => location.hash)).toBe(hash);
  await expect(page.locator('[data-editor]')).toBeVisible();
  // The tools show Back once no box is picked.
  await page.locator('.strip-frames .fr').first().click();
  await page.locator('[data-act="back"]').click();
  await expect(page).toHaveURL(/#\/contents$/);
  expect(problems).toEqual([]);
  await ctx.close();
});
