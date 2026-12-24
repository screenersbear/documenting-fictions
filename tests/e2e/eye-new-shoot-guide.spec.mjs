// The Eye (Starky, 19 Dec): every New shoot starts in the guide, and its
// first slide's "I'll do it myself" leaves it for the shoot's page. The old
// "Don't show the guide again" switch is gone, so a phone that had it turned
// off gets the guide back too.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

async function openEye(browser, testInfo, guideWasOff) {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  if (guideWasOff) await ctx.addInitScript(() => localStorage.setItem('dailies_new_shoot_guide_off_v1', '1'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  return { ctx, page };
}

async function newShoot(page) {
  await page.click('.tabbar .tab[data-view="shoots"]');
  await page.waitForFunction(() => !document.querySelector('.nb-turn, .nb-slide'), null, { timeout: 3000 });
  await page.click('#addShootBtn');
}

test.describe('The Eye: New shoot starts in the guide', () => {
  test('New shoot opens the guide, with "I\'ll do it myself" on its first slide', async ({ browser }, testInfo) => {
    const { ctx, page } = await openEye(browser, testInfo, false);
    await newShoot(page);
    await expect(page.locator('#shootWizard')).toBeVisible();
    const myself = page.locator('#shootWizardMyselfBtn');
    await expect(myself).toBeVisible();
    await expect(myself).toHaveText("I'll do it myself");
    // Only on the first slide.
    await page.click('#shootWizardNextBtn');
    await expect(myself).toBeHidden();
    await ctx.close();
  });

  test('"I\'ll do it myself" leaves the guide for the page, and the next New shoot starts in it again', async ({ browser }, testInfo) => {
    const { ctx, page } = await openEye(browser, testInfo, false);
    await newShoot(page);
    await page.click('#shootWizardMyselfBtn');
    await expect(page.locator('#shootWizard')).toBeHidden();
    await expect(page.locator('#shootFront')).toBeVisible();
    // No "Guide turned off" pop-up, and nothing remembered.
    await expect(page.locator('#shootWizardOffOverlay')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('dailies_new_shoot_guide_off_v1'))).toBeNull();
    await page.evaluate(() => document.getElementById('saveShootBtn').click());
    await expect(page.locator('#shootModalOverlay')).toBeHidden();
    await page.click('#addShootBtn');
    await expect(page.locator('#shootWizard')).toBeVisible();
    await ctx.close();
  });

  test('a phone that had the guide turned off still starts New shoot in it', async ({ browser }, testInfo) => {
    const { ctx, page } = await openEye(browser, testInfo, true);
    await newShoot(page);
    await expect(page.locator('#shootWizard')).toBeVisible();
    await ctx.close();
  });

  test('the app menu no longer has a New shoot guide switch', async ({ browser }, testInfo) => {
    const { ctx, page } = await openEye(browser, testInfo, false);
    await expect(page.locator('#newShootGuideOnBtn, #newShootGuideOffBtn')).toHaveCount(0);
    await ctx.close();
  });
});
