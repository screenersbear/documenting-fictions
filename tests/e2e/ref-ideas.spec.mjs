// Ref's IDEAS (Starky, 10 Dec): shots to try, the last section. A new idea
// opens on its own page, where its kind is a tap; on the list it shows as a
// card with that kind, and Put away moves it to the foot.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

// A sheet ignores taps in its first moments (components/sheet.js).
const settle = (page) => page.waitForTimeout(500);

async function openRef(browser, testInfo, path) {
  const { ctx, page } = await freshPage(browser, testInfo, path, { returning: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await expect(page.locator('.band').first()).toBeVisible();
  return { ctx, page };
}

test.describe('Ref: Ideas', () => {
  test('Ideas is in the bar, and a new idea gets its kind and shows on the list', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRef(browser, testInfo, '/ref/#/ideas');
    await expect(page.locator('#navbar .sec-ideas')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.band-title')).toHaveText('Ideas');
    await expect(page.locator('.note')).toContainText('Keep the shots you want to try here');
    await page.click('[data-new-idea]');
    await settle(page);
    await page.fill('.sheet input[name="v"]', 'Mirror on the floor');
    await page.click('.sheet button[type="submit"]');
    await expect(page).toHaveURL(/#\/idea\//);
    await expect(page.locator('.band-short .band-line b')).toHaveText('Mirror on the floor');
    await page.click('[data-kind="prop"]');
    await expect(page.locator('[data-kind="prop"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-start-board]')).toBeDisabled();
    await page.goto('/ref/#/ideas');
    const card = page.locator('.idea-card');
    await expect(card).toHaveCount(1);
    await expect(card.locator('.card-name')).toHaveText('Mirror on the floor');
    await expect(card.locator('.flag')).toHaveText('Prop');
    await card.locator('[data-more]').click();
    await settle(page);
    await page.click('.choice[data-key="away"]');
    await expect(page.locator('.ideas-away-head')).toContainText('Put away 1');
    await expect(page.locator('.idea-card.is-away')).toHaveCount(1);
    await ctx.close();
  });
});
