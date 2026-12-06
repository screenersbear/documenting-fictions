// The Eye: a new shoot is written down for the brain once, as "planned", the
// first time it's saved (for App Hub's REPORT, which counts shoots planned).
// Never its name; its kind once it has one. Later saves write nothing more.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const lines = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('df-brain-notes-the-eye')) || { lines: [] }).lines
  .filter((l) => l.kind === 'planned').map((l) => `${l.action} ${l.item} ${JSON.stringify(l.context || {})}`));

test('a new shoot is noted once as planned, without its name', async ({ browser }, testInfo) => {
  const { page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await page.click('.tabbar .tab[data-view="shoots"]');
  await page.waitForFunction(() => !document.querySelector('.nb-turn, .nb-slide'), null, { timeout: 3000 });
  await page.click('#addShootBtn');
  await expect(page.locator('#shootWizard')).toBeVisible();
  // A blank draft isn't a shoot yet: nothing.
  await page.waitForTimeout(500);
  expect(await lines(page)).toEqual([]);
  const title = page.locator('#shootTitle');
  await expect(title).toBeVisible();
  await title.fill('Rooftop secret');
  await title.blur();
  await expect.poll(() => lines(page), { timeout: 8000 }).toEqual(['add shoot {}']);
  // Saved again: still the one line.
  await title.fill('Rooftop secret two');
  await title.blur();
  await page.waitForTimeout(2500);
  expect(await lines(page)).toEqual(['add shoot {}']);
  const all = await page.evaluate(() => localStorage.getItem('df-brain-notes-the-eye'));
  expect(all).not.toContain('Rooftop');
  expect(problems).toEqual([]);
});
