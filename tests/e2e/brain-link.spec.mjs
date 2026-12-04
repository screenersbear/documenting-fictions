// A link straight to a notebook's For the brain (?for=brain): the Mac app's documentingfictions://<notebook>/brain,
// which App Hub's GO TO APP opens. Each notebook opens on its own For the brain, and the address is put back.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const BOOKS = [['ref', 'Ref'], ['the-eye', 'The Eye'], ['contact-sheet', 'Layouts'], ['rounds', 'Rounds']];

test.describe('A link to For the brain', () => {
  for (const [id, name] of BOOKS) {
    test(`${name} opens on For the brain`, async ({ browser }, testInfo) => {
      const { ctx, page, problems } = await freshPage(browser, testInfo, `/${id}/?for=brain`, { returning: true });
      const sheet = page.locator('.dfb-sheet[aria-label="For the brain"]');
      await expect(sheet).toBeVisible({ timeout: 5000 });
      await expect(sheet.locator('.dfbn-kind').first()).toBeVisible();
      expect(new URL(page.url()).search).toBe('');
      expect(problems).toEqual([]);
      await ctx.close();
    });
  }

  test('without the link, nothing opens by itself', async ({ browser }, testInfo) => {
    const { ctx, page } = await freshPage(browser, testInfo, '/ref/?for=elsewhere', { returning: true });
    await page.waitForTimeout(800);
    await expect(page.locator('.dfb-sheet[aria-label="For the brain"]')).toHaveCount(0);
    await ctx.close();
  });
});
