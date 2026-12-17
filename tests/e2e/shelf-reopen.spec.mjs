// Opening the app (Starky, 17 Dec): back within 45 minutes it goes straight
// into the notebook you had open; away 45 minutes or more, it opens on the
// shelf with that notebook in front (data/reopen.js).
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const MIN = 60 * 1000;
// Last in Rounds, put away minsAgo minutes ago (or never noted, with null).
const leftIn = (page, id, minsAgo) => page.evaluate(([id, mins]) => {
  localStorage.setItem('df-suite-in', id);
  localStorage.setItem('df-suite-front', '0');
  if (mins === null) localStorage.removeItem('df-suite-left');
  else localStorage.setItem('df-suite-left', String(Date.now() - mins * 60 * 1000));
}, [id, minsAgo]);

test('back within 45 minutes, the app opens straight into the last notebook', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/', { returning: true });
  await leftIn(page, 'rounds', 20);
  await page.goto('/');
  await expect(page).toHaveURL(/\/rounds\/(#.*)?$/);
  await ctx.close();
});

test('away 45 minutes or more, the app opens on the shelf with the last notebook in front', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/', { returning: true });
  await leftIn(page, 'rounds', 50);
  await page.goto('/');
  await expect(page.locator('#optionsBtn')).toHaveAttribute('aria-label', 'Options for Rounds');
  expect(new URL(page.url()).pathname).toBe('/');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('df-suite-recent'))[0])).toBe('rounds');
  // Opened again straight after, it stays on the shelf.
  await page.reload();
  await expect(page.locator('#optionsBtn')).toHaveAttribute('aria-label', 'Options for Rounds');
  expect(new URL(page.url()).pathname).toBe('/');
  await ctx.close();
});

test('inside a notebook, put away and brought back after 45 minutes, it goes to the shelf', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/', { returning: true });
  await leftIn(page, 'contact-sheet', null);
  await page.goto('/');
  await expect(page).toHaveURL(/\/contact-sheet\/(#.*)?$/);
  await expect.poll(() => page.evaluate(() => !!window.DFReopen)).toBe(true);
  // Put away an hour ago, then brought back.
  await page.evaluate((ago) => {
    const set = (v) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    set('hidden'); document.dispatchEvent(new Event('visibilitychange'));
    localStorage.setItem('df-suite-left', String(Date.now() - ago));
    set('visible'); document.dispatchEvent(new Event('visibilitychange'));
  }, 60 * MIN);
  await expect(page.locator('#optionsBtn')).toHaveAttribute('aria-label', 'Options for Layouts');
  expect(new URL(page.url()).pathname).toBe('/');
  await ctx.close();
});
