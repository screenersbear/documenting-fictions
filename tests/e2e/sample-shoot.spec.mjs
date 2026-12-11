// The sample shoot (the guided layer, plan of 5 Dec): SHOW ME A SAMPLE SHOOT
// in the shelf's Options walks made-up Noor through all four notebooks, five
// stops, each notebook opened at her part by its own hand-off code (Ref makes
// her board, Layouts her two posts). Nothing of yours is touched: the
// notebooks keep the sample under their own names while it's walked. Back on
// the shelf the walk ends; CLEAR THE SAMPLE takes it all away. Someone new is
// offered it once.
import { test, expect, chromium } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const card = (page) => page.locator('.df-walk');
async function next(page, label) {
  await card(page).locator('[data-walk-main]').click();
  await expect(card(page).locator('.df-walk-label')).toHaveText(label, { timeout: 15000 });
}
const sampleDbs = (page) => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).filter((n) => n.startsWith('df-sample-')).sort());

test('the walk: Rounds, Ref, The Eye, Layouts, Rounds, then back to a shelf that is still yours', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  // Layouts makes the posts from Blobs it keeps in the phone's database, and
  // Playwright's WebKit can't keep a Blob there (its windows are private
  // ones; layouts-from-eye.spec.mjs). So on the iPhone project this runs in
  // Chromium made to look like that iPhone.
  const own = browser.browserType().name() === 'webkit' ? await chromium.launch() : null;
  const { ctx, page, problems } = await freshPage(own || browser, testInfo, '/', { returning: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => localStorage.setItem('rounds-book', 'fern'));
  await page.reload();
  await page.click('#optionsBtn');
  await page.locator('.sheet.opts [data-sample-start]').click();

  // 1. Rounds, at Noor.
  await expect(page).toHaveURL(/\/rounds\/.*person.sample-noor/);
  await expect(card(page).locator('.df-walk-label')).toHaveText('Sample · 1 of 5 · Rounds');
  await expect(card(page).locator('.df-walk-title')).toHaveText('Noor said yes, which passed her to Ref.');
  await expect(page.locator('#view .person-name')).toHaveText('Noor Haddad');
  // Your things, as they were; the sample's apart.
  expect(await page.evaluate(() => window.DF_SUITE.sample)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('rounds-book'))).toBe('fern');

  // 2. Ref makes her board from her yes.
  await next(page, 'Sample · 2 of 5 · Ref');
  await expect(page).toHaveURL(/\/ref\/.*#\/board\/.+$/, { timeout: 15000 });
  await expect(page.getByText('Noor Haddad').first()).toBeVisible();

  // 3. The Eye, at the delivered shoot.
  await next(page, 'Sample · 3 of 5 · The Eye');
  await expect(page.locator('#shootFrontTitle')).toHaveText('Noor Haddad');
  await expect(page.locator('#shootLessonsLearned')).toHaveValue('Start with a few minutes of talk about their work before the first frame.');

  // 4. Layouts makes the two posts from her finals.
  await next(page, 'Sample · 4 of 5 · Layouts');
  const posts = page.locator('.sheet-posts');
  await expect(posts).toBeVisible({ timeout: 15000 });
  await expect(posts.locator('.posts-title')).toHaveText("Two posts from Noor's portraits");
  await page.waitForTimeout(500); // a sheet ignores taps for its first 450ms

  // 5. Rounds again: the next move is YOUR PHOTOS ARE UP.
  await next(page, 'Sample · 5 of 5 · Rounds');
  await expect(page.locator('#view .person-name')).toHaveText('Noor Haddad');
  await expect(page.locator('#view')).toContainText('Your photos are up');
  // The shelf is outside the sample, so her page there isn't offered.
  await page.waitForTimeout(500);
  await expect(page.locator('.person-everything')).toHaveCount(0);
  await expect(card(page).locator('[data-walk-main]')).toHaveText('Finish');

  // Finish: the shelf, the walk over, the sample kept until it's cleared.
  await card(page).locator('[data-walk-main]').click();
  await expect.poll(() => new URL(page.url()).pathname).toMatch(/^\/(index\.html)?$/);
  await expect(page.locator('#optionsBtn')).toBeVisible();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('df-sample'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('rounds-book'))).toBe('fern');
  expect(await sampleDbs(page)).toContain('df-sample-rounds');
  // Options waits while the notebook's book is put back on the shelf.
  const clear = page.locator('.sheet.opts [data-sample-clear]');
  await expect(async () => {
    await page.click('#optionsBtn');
    await expect(clear).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15000 });
  await page.waitForTimeout(500); // a sheet ignores taps for its first 450ms
  await clear.click();
  await expect.poll(() => sampleDbs(page)).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('df-sample:')))).toEqual([]);
  await expect(page.locator('.sheet.opts [data-sample-clear]')).toHaveCount(0);

  // Rounds outside the walk has no Noor.
  await page.goto('/rounds/#/people');
  await expect(page.locator('#view')).not.toContainText('Noor Haddad');
  await expect(card(page)).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
  if (own) await own.close();
});

test('END THE WALK goes back to the shelf at any stop', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/', { returning: true });
  await page.click('#optionsBtn');
  await page.locator('.sheet.opts [data-sample-start]').click();
  await expect(card(page).locator('.df-walk-label')).toHaveText('Sample · 1 of 5 · Rounds');
  await card(page).locator('[data-walk-end]').click();
  await expect(page).not.toHaveURL(/\/rounds\//);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('df-sample'))).toBeNull();
  await ctx.close();
});

test('someone new is offered it once; NOT NOW leaves it in Options', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/');
  const offer = page.locator('.sheet.sample-offer');
  await expect(offer).toBeVisible({ timeout: 5000 });
  await expect(offer.locator('h2')).toHaveText('See a sample shoot first?');
  await offer.locator('[data-sample-later]').click();
  await expect(offer).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(2000);
  await expect(offer).toHaveCount(0);
  await page.click('#optionsBtn');
  await expect(page.locator('.sheet.opts [data-sample-start]')).toHaveText('Show me a sample shoot');
  await ctx.close();
});
