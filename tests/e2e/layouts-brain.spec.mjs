// Layouts: For the brain (Options). What Layouts writes down for shakusky's brain:
// a row a kind with its switch, each choice landing as a line once it's
// made, and nothing written of a kind he switched off. The lines stay in
// this browser (the format is the brain's docs/lesson-format.md).
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const lines = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('df-brain-notes-contact-sheet')) || { lines: [] }).lines.map((l) => `${l.kind} ${l.action} ${l.item}`));

async function openOptions(page) {
  await page.click('[data-app-menu]');
  const sheet = page.locator('.opt-sheet');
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

test.describe('Layouts: For the brain', () => {
  test('a colour picked lands as a line; a kind switched off writes nothing', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
    expect(await lines(page)).toEqual([]);

    let options = await openOptions(page);
    await options.locator('[data-color="mango"]').click();
    await expect(options.locator('[data-color="mango"]')).toHaveAttribute('aria-checked', 'true');
    expect(await lines(page)).toEqual(['colors pick Mango']);
    await options.locator('[data-close], .sheet-close').first().click();

    let brain = await openBrain(page);
    await expect(brain.locator('.dfbn-kind .dfb-title')).toHaveText(['New layouts', 'Slide grids', 'Exports', 'Notebook color']);
    await expect(brain.locator('.dfbn-switch[aria-checked="true"]')).toHaveCount(4);
    await expect(brain.locator('.dfbn-recent li').first()).toContainText('pick Mango');
    await expect(brain.locator('[data-waiting]')).toHaveText('1 new line since you last saved.');

    const color = brain.locator('.dfbn-kind[data-kind="colors"]');
    await color.locator('.dfbn-switch').click();
    await expect(color.locator('.dfbn-switch')).toHaveAttribute('aria-checked', 'false');
    await expect(color.locator('.dfbn-said')).toHaveText('Saved. Notebook color: off, nothing of it is written.');
    await brain.locator('[data-close]').click();
    await expect(brain).toHaveCount(0);

    options = await openOptions(page);
    await options.locator('[data-color="fern"]').click();
    await expect(options.locator('[data-color="fern"]')).toHaveAttribute('aria-checked', 'true');
    expect(await lines(page)).toEqual(['colors pick Mango']);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('with the brain\'s notes gone, Options and its colours work the same', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
    await page.evaluate(() => { delete window.DFBrainNotes; delete window.DFBrainSheet; });
    const options = await openOptions(page);
    await options.locator('[data-color="berry"]').click();
    await expect(options.locator('[data-color="berry"]')).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => document.documentElement.dataset.book)).toBe('berry');
    await options.locator('[data-brain]').click();
    await expect(page.locator('.dfb-sheet')).toHaveCount(0);
    expect(await lines(page)).toEqual([]);
    expect(problems).toEqual([]);
    await ctx.close();
  });
});
