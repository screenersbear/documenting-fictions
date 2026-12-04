// On a person's page (Starky, 1 Dec: "not in the options only"): YES, LET'S
// SHOOT and + PROMISE under their name. A promise due today (or late) shows
// as a card on Today, and a tap says what to do with it. (Which promises
// and when Yes shows are unit tested: tests/unit/rounds/promises, pitch.)
import { test, expect } from '@playwright/test';
import { openRounds, goTo, opened, importCsv, weekdayNow } from './_rounds.mjs';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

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

test('+ PROMISE on their page adds one; due today, it is a card on Today that opens what to do', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await expect(page.locator('#view .person-act')).toHaveText(["Yes, let's shoot", 'Promise']);
  await page.click('#view .person-acts [data-add-promise]');
  const add = await opened(page, 'A promise with June');
  await add.locator('#promiseWhat').fill('Send the selects');
  await add.locator('#promiseDue').fill(iso(weekdayNow()));
  await add.locator('[data-save]').click();
  await expect(page.locator('#toast')).toContainText('Promise added.');
  await expect(page.locator('#view .person-promises .prom-what')).toHaveText(['Send the selects']);
  await page.screenshot({ path: testInfo.outputPath('person.png') });
  await goTo(page, 'today');
  const card = page.locator('#view .today-prom');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.today-prom-tag')).toHaveText('You promised · Due today');
  await expect(card.locator('.prom-what')).toHaveText('Send the selects');
  await expect(card.locator('.prom-line')).toHaveText('June Park');
  await page.screenshot({ path: testInfo.outputPath('today.png') });
  await card.click();
  const act = await opened(page, 'You promised June');
  await act.locator('[data-key="go"]').click();
  await expect(card).toHaveCount(0);
  expect(problems).toEqual([]);
  await ctx.close();
});

test("YES, LET'S SHOOT on their page makes them a Client, and then it's gone", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await page.click('#view .person-acts [data-yes]');
  await expect(page.locator('#view .person-line')).toHaveText('Client now.');
  await expect(page.locator('#view .person-act')).toHaveText(['Promise']);
  expect(problems).toEqual([]);
  await ctx.close();
});

test("the next move's date picks another day for it (Starky, 4 Dec)", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  const when = page.locator('#view .person-next-when');
  await expect(when).toHaveText('Today');
  const d = weekdayNow(); d.setDate(d.getDate() + 28); // the same weekday, so never a day off
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  await page.locator('#view [data-move-day]').fill(iso(d));
  await expect(when).toContainText(`${d.getDate()} ${MONTHS[d.getMonth()]}`);
  await expect(page.locator('#view .person-next-what')).toHaveText('Check in');
  // Gone from Today: it's for later now.
  await goTo(page, 'today');
  await expect(page.locator('#view .today-card', { hasText: 'June Park' })).toHaveCount(0);
  // The move itself still opens its sheet.
  await goTo(page, 'people');
  await page.locator('#view .person-card', { hasText: 'June Park' }).click();
  await expect(page.locator('#view [data-move-day]')).toHaveValue(iso(d));
  await page.locator('#view [data-move]').click();
  await expect(page.locator('.sheet')).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath('moved.png') });
  expect(problems).toEqual([]);
  await ctx.close();
});
