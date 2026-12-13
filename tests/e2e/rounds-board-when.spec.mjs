// Starky, 11 Dec: WHEN on the one sheet (a thank-you sent a day late is
// logged that day), and a yes asks for a mood board and its date in place
// of a thank-you (pages/board-plan.js; data/board-plan.js is unit tested).
import { test, expect } from '@playwright/test';
import { openRounds, goTo, opened, importCsv, weekdayNow } from './_rounds.mjs';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Counted from the page's today: on a Sunday the page is moved on to Monday.
const daysOn = (n) => { const d = weekdayNow(); d.setDate(d.getDate() + n); return d; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

async function junesPage(browser, testInfo) {
  const r = await openRounds(browser, testInfo);
  await importCsv(r.page, 'name,group,instagram\nJune Park,regular,@junepark\n');
  const s = await opened(r.page, 'Import people');
  await s.locator('[data-add]').click();
  await expect(s).toHaveCount(0);
  await goTo(r.page, 'people');
  await r.page.locator('#view .person-card', { hasText: 'June Park' }).click();
  return r;
}

test('WHEN on the one sheet: a move logged for yesterday is down for yesterday; a day to come goes back to today', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await page.click('#view [data-move]');
  const s = await opened(page, 'June Park');
  await expect(s.locator('.move-handle')).toContainText('Today, ');
  await expect(s.locator('.one-when .moment-when-words')).toContainText('Today, ');
  await s.locator('#oneDay').fill(iso(daysOn(3)));
  await s.locator('#oneDay').dispatchEvent('change');
  await expect(s.locator('#oneDay')).toHaveValue(iso(daysOn(0)));
  await s.locator('#oneDay').fill(iso(daysOn(-1)));
  await s.locator('#oneDay').dispatchEvent('change');
  await expect(s.locator('.one-when .moment-when-words')).toContainText('Yesterday, ');
  await expect(s.locator('.move-handle')).not.toContainText('Today');
  await page.screenshot({ path: testInfo.outputPath('when.png') });
  await s.locator('[data-done]').click();
  await expect(page.locator('#toast')).toContainText('Done.');
  await expect(page.locator('#view .so-far-row').first().locator('.so-far-day')).toHaveText(short(daysOn(-1)));
  expect(problems).toEqual([]);
  await ctx.close();
});

test('a yes asks for a mood board: SET THE DATE promises it by then; NO MOOD BOARD just does it; Undo puts it back', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await page.click('#view .person-acts [data-yes]');
  await (await opened(page, 'Shooting together soon?')).locator('[data-key="yes"]').click();
  await expect(page.locator('#view .person-next-what')).toHaveText('Plan the mood board');
  await page.click('#view [data-move]');
  let s = await opened(page, 'Mood board for June');
  await expect(s.locator('#boardDay')).toHaveValue(iso(daysOn(7)));
  await s.locator('#boardDay').fill(iso(daysOn(-2)));
  await s.locator('#boardDay').dispatchEvent('change');
  await expect(s.locator('#boardDay')).toHaveValue(iso(daysOn(7))); // a day gone by: a week on
  await s.locator('#boardDay').fill(iso(daysOn(10)));
  await s.locator('#boardDay').dispatchEvent('change');
  await page.screenshot({ path: testInfo.outputPath('board.png') });
  await s.locator('[data-board-set]').click();
  await expect(page.locator('#toast')).toContainText('Mood board due');
  await expect(page.locator('#view .person-promises .prom-what')).toHaveText(['Mood board']);
  await expect(page.locator('#view .so-far-what', { hasText: 'Set a mood board date' })).toHaveCount(1);
  await page.locator('#toast [class*="action"]').click();
  await expect(page.locator('#view .person-promises')).toHaveCount(0);
  await expect(page.locator('#view .person-next-what')).toHaveText('Plan the mood board');
  await page.click('#view [data-move]');
  s = await opened(page, 'Mood board for June');
  await s.locator('[data-board-none]').click();
  await expect(page.locator('#toast')).toContainText('No mood board this time.');
  await expect(page.locator('#view .person-promises')).toHaveCount(0);
  await expect(page.locator('#view .person-next-what')).not.toHaveText('Plan the mood board');
  expect(problems).toEqual([]);
  await ctx.close();
});
