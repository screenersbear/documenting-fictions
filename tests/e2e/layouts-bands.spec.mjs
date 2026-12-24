// Layouts' band (Starky, 14 Nov): only Options, no + (the list left on 18
// Dec with the app-wide Pending list). NEW
// LAYOUT sits beside the list it adds to, "Newest first N".
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

test('Layouts: Options only in the band; NEW LAYOUT beside the list starts a new one', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.band').first()).toBeVisible();
  const buttons = await page.$$eval('.band:not(.band-short) .band-btns button', (els) => els.map((b) => b.getAttribute('aria-label')));
  expect(buttons).toEqual(['Options']);
  await expect(page.locator('[data-band-add]')).toHaveCount(0);
  const head = page.locator('.list-head', { hasText: 'Newest first' });
  const add = head.locator('.list-act', { hasText: 'New layout' });
  await expect(add).toBeVisible();
  expect(Math.round((await add.boundingBox()).height)).toBe(44);
  await add.click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  // It starts on Size, with nothing to type yet: the title comes third and can be skipped (24 Dec).
  await expect(page.locator('.sheet-guide .page-title')).toHaveText('Size');
  await expect(page.locator('.sheet-guide .guide-mark-name')).toHaveText(['Size', 'Template', 'Title', 'Photos']);
  await expect(page.locator('.sheet-guide [data-next]')).toHaveText('Next: Template');
  await expect(page.locator('.sheet-guide input')).toHaveCount(0);
  await ctx.close();
});
