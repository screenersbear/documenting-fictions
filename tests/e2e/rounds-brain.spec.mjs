// Rounds: For the brain (Options). What Rounds writes down for shakusky's
// brain: a row a kind with its switch, each choice landing as a line once
// it's made, and nothing written of a kind he switched off. The lines stay in
// this browser (the format is the brain's docs/lesson-format.md).
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const lines = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('df-brain-notes-rounds')) || { lines: [] }).lines.map((l) => `${l.kind} ${l.action} ${l.item}`));

async function openOptions(page) {
  await page.click('#view [data-app-menu]');
  const sheet = page.locator('.sheet', { has: page.locator('h2', { hasText: 'Options' }) });
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(500); // the sheet has slid up
  return sheet;
}
async function openBrain(page) {
  const options = await openOptions(page);
  await options.locator('[data-brain]').click();
  const sheet = page.locator('.dfb-sheet[aria-label="For the brain"]');
  await expect(sheet).toBeVisible();
  return sheet;
}

test.describe('Rounds: For the brain', () => {
  test('moves a day set lands as a line; a kind switched off writes nothing', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/rounds/#/today', { returning: true });
    await expect(page.locator('#view .band')).toBeVisible();
    expect(await lines(page)).toEqual([]);

    let options = await openOptions(page);
    await options.locator('[data-step="1"]').click();
    await expect(options.locator('[data-n]')).toHaveText('4');
    await expect.poll(() => lines(page)).toEqual(['pace change 4 a day']);
    await options.locator('[data-close]').first().click();

    let brain = await openBrain(page);
    await expect(brain.locator('.dfbn-kind .dfb-title')).toHaveText(['Moves done', 'Moves put off', 'Moves a day']);
    await expect(brain.locator('.dfbn-switch[aria-checked="true"]')).toHaveCount(3);
    await expect(brain.locator('.dfbn-recent li').first()).toContainText('change 4 a day');
    await expect(brain.locator('[data-waiting]')).toHaveText('1 new line since you last saved.');

    const pace = brain.locator('.dfbn-kind[data-kind="pace"]');
    await pace.locator('.dfbn-switch').click();
    await expect(pace.locator('.dfbn-switch')).toHaveAttribute('aria-checked', 'false');
    await expect(pace.locator('.dfbn-said')).toHaveText('Saved. Moves a day: off, nothing of it is written.');
    await brain.locator('[data-close]').click();
    await expect(brain).toHaveCount(0);

    options = await openOptions(page);
    await options.locator('[data-step="-1"]').click();
    await expect(options.locator('[data-n]')).toHaveText('3');
    await page.waitForTimeout(300);
    expect(await lines(page)).toEqual(['pace change 4 a day']);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('with the brain\'s notes gone, Options works the same', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/rounds/#/today', { returning: true });
    await expect(page.locator('#view .band')).toBeVisible();
    await page.evaluate(() => { delete window.DFBrainNotes; delete window.DFBrainSheet; });
    const options = await openOptions(page);
    await options.locator('[data-step="1"]').click();
    await expect(options.locator('[data-n]')).toHaveText('4');
    await options.locator('[data-brain]').click();
    await expect(page.locator('.dfb-sheet')).toHaveCount(0);
    expect(await lines(page)).toEqual([]);
    expect(problems).toEqual([]);
    await ctx.close();
  });
});
