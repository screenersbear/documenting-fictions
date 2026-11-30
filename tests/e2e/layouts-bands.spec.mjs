// Layouts' band (Starky, 14 Nov): only two buttons, no + (the list and
// Options since 29 Nov: the list took Notebooks' place, round 2 list/). NEW
// LAYOUT sits beside the list it adds to, "Newest first N".
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

test('Layouts: the list and Options only in the band; NEW LAYOUT beside the list starts a new one', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.band').first()).toBeVisible();
  const buttons = await page.$$eval('.band:not(.band-short) .band-btns button', (els) => els.map((b) => b.getAttribute('aria-label')));
  expect(buttons).toEqual(['Pending: nothing', 'Options']);
  await expect(page.locator('[data-band-add]')).toHaveCount(0);
  const head = page.locator('.list-head', { hasText: 'Newest first' });
  const add = head.locator('.list-act', { hasText: 'New layout' });
  await expect(add).toBeVisible();
  expect(Math.round((await add.boundingBox()).height)).toBe(44);
  await add.click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  // It starts on Size: Size and Template are its only steps (21 Nov, no Name step).
  await expect(page.locator('.sheet-guide .page-title')).toHaveText('Size');
  await expect(page.locator('.sheet-guide .guide-mark-name')).toHaveText(['Size', 'Template']);
  await expect(page.locator('.sheet-guide [data-next]')).toHaveText('Next: Template');
  await expect(page.locator('.sheet-guide input')).toHaveCount(0);
  await ctx.close();
});
