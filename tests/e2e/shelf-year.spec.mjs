// The year (round 2, connect/15; a growth recap since 18 Dec): from December,
// the shelf's Options has YOUR YEAR: what you made and tried, each number
// beside its notebook's mark, then the kinds of shoot and styles tried for the
// first time and who you shot with last year; SHARE saves it as a picture.
// The pencil sheet says "Your year is ready" on top till it's opened. Before
// the first December there's no row for it. (Each notebook leaves its
// numbers as it opens: tested with each one's people-out, in the unit tests.)
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { freshPage } from './_helpers.mjs';

// The page's day moved to 3 December 2026 (only the date: every timer runs as it is).
function inDecember() {
  const Real = Date;
  const shift = new Real(2026, 11, 3, 10, 0, 0).getTime() - Real.now();
  window.Date = class extends Real {
    constructor(...args) { super(...(args.length ? args : [Real.now() + shift])); }
    static now() { return Real.now() + shift; }
  };
}
// What the notebooks left for the year page, as they would.
function numbers() {
  const at = '2026-12-01T10:00:00.000Z';
  const put = (app, years) => localStorage.setItem(`df-year-${app}`, JSON.stringify({ at, years }));
  put('the-eye', { 2026: { shoots: 14, ideas: 3, kinds: ['Beauty'], styles: ['Surreal', 'Documentary'] }, 2025: { shoots: 2 } });
  put('rounds', { 2026: { newPeople: 5, twice: 1, faded: ['Ana Lima'] } });
  put('ref', { 2026: { boards: 9 } });
  put('contact-sheet', { 2026: { posts: 1 } });
}

async function onShelf(browser, testInfo, scripts) {
  const r = await freshPage(browser, testInfo, '/', { returning: true });
  for (const s of scripts) await r.ctx.addInitScript(s);
  await r.page.setViewportSize({ width: 390, height: 844 });
  await r.page.reload();
  await expect.poll(() => r.page.evaluate(() => Number(getComputedStyle(document.getElementById('shelfBar')).opacity)), { timeout: 5000 }).toBe(1);
  return r;
}
async function options(page) {
  await page.click('#optionsBtn');
  await expect(page.locator('.sheet.opts [data-connect]')).toBeVisible();
  await page.waitForTimeout(300);
}

test("in December, the pencil sheet says Your year is ready: what you made and tried, and a picture of it to share", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await onShelf(browser, testInfo, [inDecember, numbers]);
  await options(page);
  await expect(page.locator('.sheet.opts [data-year]')).toHaveCount(1);
  await page.locator('.sheet.opts [data-year-ready]').click();
  const year = page.locator('.year-page');
  await expect(year).toBeVisible();
  await expect(year.locator('.connect-head h2')).toHaveText('Your year');
  await expect(year.locator('.year-title')).toHaveText('2026');
  await expect(year.locator('.year-intro')).toHaveText('What you made and tried this year, and who you made it with.');
  await expect(year.locator('.year-n')).toHaveText(['14', '3', '5', '1', '9', '1']);
  await expect(year.locator('.year-words')).toHaveText(['shoots made', 'ideas tried', 'new collaborators', 'person shot with twice or more', 'boards made', 'post']);
  expect(await year.locator('.year-mark').evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor))).toEqual([
    'rgb(255, 209, 0)', 'rgb(255, 209, 0)', 'rgb(49, 61, 69)', 'rgb(49, 61, 69)', 'rgb(10, 79, 214)', 'rgb(204, 46, 138)']);
  await expect(year.locator('.year-label')).toHaveText(['Kinds of shoot you tried for the first time', 'Styles you tried for the first time', 'Shot with last year, not yet this year']);
  await expect(year.locator('.year-item')).toHaveText(['Beauty', 'Surreal', 'Documentary', 'Ana Lima']);

  // SHARE: the share sheet on a phone; here, where there's none, a download.
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }));
  const [download] = await Promise.all([page.waitForEvent('download'), year.locator('[data-share]').click()]);
  // WebKit on Linux (the iPhone tests on GitHub) puts _ for each space in the name.
  expect(download.suggestedFilename().replace(/_/g, ' ')).toBe('Your year 2026.png');
  await expect(page.locator('.toast')).toContainText('Your year is in your downloads');
  // The picture: three times the page's width, on paper.
  const size = await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    return [img.naturalWidth, img.naturalHeight > img.naturalWidth];
  }, `data:image/png;base64,${(await readFile(await download.path())).toString('base64')}`);
  expect(size).toEqual([1170, true]);

  await year.locator('[data-back]').click();
  await expect(year).toHaveCount(0);
  // Opened once, the line on top of the pencil sheet goes.
  await options(page);
  await expect(page.locator('.sheet.opts [data-year-ready]')).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('a year with nothing left yet reads as nothing; before the first December, no row', async ({ browser }, testInfo) => {
  const dec = await onShelf(browser, testInfo, [inDecember]);
  await options(dec.page);
  await dec.page.locator('.sheet.opts [data-year]').click();
  const year = dec.page.locator('.year-page');
  await expect(year.locator('.year-n')).toHaveText(['0', '0', '0', '0', '0', '0']);
  await expect(year.locator('.year-none')).toHaveText('Nothing tried for the first time yet. New kinds of shoot and new styles show here.');
  await dec.ctx.close();

  const nov = await onShelf(browser, testInfo, [numbers]);
  await options(nov.page);
  // (Today is before 1 Dec 2026 while these tests are new; after that, the row shows last year's.)
  const shown = await nov.page.evaluate(() => window.DFYear.yearShown(window.DFDataParts.todayStr()));
  await expect(nov.page.locator('.sheet.opts [data-year]')).toHaveCount(shown ? 1 : 0);
  await nov.ctx.close();
});
