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
  await expect(page.locator('#view .person-act')).toHaveText(['Shooting together soon?', 'Promise']);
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

test("SHOOTING TOGETHER SOON? asks, and a yes makes them a Client with the mood board to plan next (11 Dec); then it's gone (Starky, 5 Dec)", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await page.click('#view .person-acts [data-yes]');
  const ask = await opened(page, 'Shooting together soon?');
  await expect(ask.locator('.choice-label')).toHaveText(['Yes, as a collaborator', 'Yes, as a client', 'Not yet. Pitch them', 'Not now']);
  await page.screenshot({ path: testInfo.outputPath('ask.png') });
  await ask.locator('[data-key="no"]').click();
  await expect(page.locator('#view .person-line')).not.toHaveText('Client now.');
  await page.click('#view .person-acts [data-yes]');
  await (await opened(page, 'Shooting together soon?')).locator('[data-key="yes"]').click();
  await expect(page.locator('#view .person-line')).toHaveText('Client now.');
  await expect(page.locator('#toast')).toContainText('June is a Client now. Plan the mood board next.');
  await expect(page.locator('#view .person-next-what')).toHaveText('Plan the mood board');
  await expect(page.locator('#view .person-act')).toHaveText(['Promise']);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('SHOOTING TOGETHER SOON? > YES, AS A COLLABORATOR makes them a Regular with Working together next; the menu can make it a client yes (Starky, 7 Dec)', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await page.click('#view .person-acts [data-yes]');
  await (await opened(page, 'Shooting together soon?')).locator('[data-key="collab"]').click();
  await expect(page.locator('#toast')).toContainText('June is a collaborator.');
  await expect(page.locator('#view .person-line')).toContainText('Regular');
  await expect(page.locator('#view .person-line')).not.toContainText('Client');
  await expect(page.locator('#view .person-next-what')).toHaveText('Working together');
  await expect(page.locator('#view .person-act')).toHaveText(['Promise']);
  // The menu still asks, marked as said; a client yes from there.
  await page.click('#view [data-band-more]');
  const m = await opened(page, 'June Park');
  await expect(m.locator('.choice', { hasText: 'Shooting together soon?' })).toContainText('They said yes, as a collaborator.');
  await m.locator('.choice', { hasText: 'Shooting together soon?' }).click();
  const ask = await opened(page, 'Shooting together soon?');
  await expect(ask.locator('[data-key="collab"]')).toHaveClass(/current/);
  await ask.locator('[data-key="yes"]').click();
  await expect(page.locator('#view .person-line')).toHaveText('Client now.');
  // And back to a collaborator: Client goes again.
  await page.click('#view [data-band-more]');
  await (await opened(page, 'June Park')).locator('.choice', { hasText: 'Shooting together soon?' }).click();
  await (await opened(page, 'Shooting together soon?')).locator('[data-key="collab"]').click();
  await expect(page.locator('#view .person-line')).not.toContainText('Client');
  await expect(page.locator('#view .person-next-what')).toHaveText('Working together');
  expect(problems).toEqual([]);
  await ctx.close();
});

test('SHOOTING TOGETHER SOON? > NOT YET opens the one sheet on a Pitch', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await page.click('#view .person-acts [data-yes]');
  await (await opened(page, 'Shooting together soon?')).locator('[data-key="pitch"]').click();
  const one = page.locator('.sheet.one-sheet');
  await expect(one).toHaveCount(1);
  await expect(one.locator('[data-kind="pitch"]')).toHaveAttribute('aria-pressed', 'true');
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
  await expect(page.locator('#toast')).toContainText(`Moved to`);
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

test("on an iPhone their Instagram opens in Instagram's app, not a browser page left blank (Starky, 5 Dec)", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await junesPage(browser, testInfo);
  await page.evaluate(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15' }));
  const pages = ctx.pages().length;
  await page.click('#view a.person-handle');
  // No Instagram app here: nothing left open, and the toast offers the web page.
  await expect(page.locator('#toast')).toContainText("Instagram didn't open.", { timeout: 5000 });
  await expect(page.locator('#toast .toast-action')).toHaveText('Open the web page');
  expect(ctx.pages().length).toBe(pages);
  await expect(page.locator('#view .person-name')).toHaveText('June Park');
  expect(problems).toEqual([]);
  await ctx.close();
});
