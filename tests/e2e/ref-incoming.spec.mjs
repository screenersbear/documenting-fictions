// Ref's INCOMING (Starky, 7 Dec): boards the other notebooks ask for (a yes
// from Rounds) come in here, and Mood boards shows only the boards. Tucked
// away, an ask waits under SET ASIDE until its board is started. And Tags'
// parts fold shut with a tap on their heading, and stay folded.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

async function openRef(browser, testInfo, path) {
  const { ctx, page } = await freshPage(browser, testInfo, path, { returning: true });
  await page.setViewportSize({ width: 390, height: 844 });
  // Drawn again at the new size (the page measures the screen as it loads), so the bar is where a tap lands.
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await expect(page.locator('.band').first()).toBeVisible();
  return { ctx, page };
}
const passYes = (page) => page.evaluate(async () => (await window.DFData.saveLink({ fromApp: 'rounds', fromId: 'p1', toApp: 'ref', toId: '', type: 'new-client', name: 'Dana Ortiz', handle: 'danaortiz.studio', pitched: '2026-11-03' })).id);

test.describe('Ref: Incoming', () => {
  test('Ref opens at Incoming, and the shelf\'s Mood boards tab still opens at Mood boards (Starky, 23 Dec)', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRef(browser, testInfo, '/ref/');
    await expect(page).toHaveURL(/#\/incoming$/);
    await expect(page.locator('.band-title')).toHaveText('Incoming');
    await expect(page.locator('#navbar .sec-incoming')).toHaveAttribute('aria-current', 'page');
    await page.goto('about:blank'); // a new address alone isn't Ref opening again
    await page.goto('/ref/?at=boards');
    await expect(page).toHaveURL(/#\/boards$/);
    await expect(page.locator('#navbar .sec-boards')).toHaveAttribute('aria-current', 'page');
    await ctx.close();
  });

  test('the section bar has Incoming first, then Mood boards, Tags and Ideas; nothing in yet says so', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRef(browser, testInfo, '/ref/#/boards');
    await expect(page.locator('#navbar .sec span')).toHaveText(['Incoming', 'Mood boards', 'Tags', 'Ideas']);
    await page.click('#navbar .sec-incoming');
    await expect(page).toHaveURL(/#\/incoming$/);
    await expect(page.locator('#navbar .sec-incoming')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.band-title')).toHaveText('Incoming');
    await expect(page.locator('.in-empty p')).toContainText('Nothing in yet');
    await ctx.close();
  });

  test('a yes lands in Incoming, not on Mood boards; tucked away it waits under Set aside', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRef(browser, testInfo, '/ref/#/boards');
    const id = await passYes(page);
    await page.reload();
    await expect(page.locator('.board-cards')).toHaveCount(1);
    await expect(page.locator('.df-slip')).toHaveCount(0);
    await page.goto('/ref/#/incoming');
    const slip = page.locator('.df-slip');
    await expect(slip.locator('.df-slip-title')).toHaveText('Shooting with Dana Ortiz');
    await expect(page.locator('.in-empty')).toHaveCount(0);
    await slip.locator('[data-slip-later]').click();
    await expect(page.locator('.df-slip')).toHaveCount(0);
    const row = page.locator('.in-ask');
    await expect(row.locator('.in-ask-name')).toHaveText('Shooting with Dana Ortiz');
    await expect(row.locator('.in-ask-meta')).toHaveText(/^@danaortiz\.studio · Agreed \d{1,2} \w{3}\.$/);
    await expect(page.locator('.list-head h2')).toContainText('Set aside');
    await row.locator('[data-ask-start]').click();
    await expect(page).toHaveURL(/#\/board\/.+$/);
    expect((await page.evaluate((x) => window.DFData.getLink(x), id)).toId).toBeTruthy();
    await page.goto('/ref/#/incoming');
    await expect(page.locator('.in-ask')).toHaveCount(0);
    await expect(page.locator('.in-empty')).toBeVisible();
    await page.goto('/ref/#/boards');
    await expect(page.locator('.board-card .card-name')).toHaveText(['Dana Ortiz']);
    await ctx.close();
  });
});

test.describe('Ref: Tags fold', () => {
  test('a tap on Your photos or Your tags folds it shut, and it stays so', async ({ browser }, testInfo) => {
    const { ctx, page } = await openRef(browser, testInfo, '/ref/#/folders');
    const photos = page.locator('[data-fold="photos"]');
    await expect(photos).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.tag-row.special')).toHaveCount(3);
    await expect(page.locator('.tag-row.special').first()).toBeVisible();
    await photos.click();
    await expect(photos).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.tag-row.special').first()).toBeHidden();
    await page.locator('[data-fold="mine"]').click();
    await expect(page.locator('[data-fold="mine"]')).toHaveAttribute('aria-expanded', 'false');
    await page.reload();
    await expect(page.locator('[data-fold="photos"]')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.tag-row.special').first()).toBeHidden();
    await page.locator('[data-fold="photos"]').click();
    await expect(page.locator('.tag-row.special').first()).toBeVisible();
    await ctx.close();
  });
});
