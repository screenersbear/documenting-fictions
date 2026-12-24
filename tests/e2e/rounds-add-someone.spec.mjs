// Adding someone in Rounds (Starky, 23 Dec): + SOMEONE NEW is a button of
// its own beside + CONNECTION on Today. ADD SOMEONE, wherever it opens, can
// put them on the Dream list (DREAM PERSON) and go straight on to a
// connection with them (ADD + CONNECTION).
import { test, expect } from '@playwright/test';
import { openRounds, eyeShoot, goTo, opened, doneNoSheet, doneWhat } from './_rounds.mjs';

test('+ SOMEONE NEW on Today: a dream person, then a connection right away', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openRounds(browser, testInfo, '/rounds/', eyeShoot);
  await expect(page.locator('#view .today-adds button')).toHaveText(['Connection', 'Someone new']);
  // Both, and the arc, fit across the phone.
  expect(await page.evaluate(() => document.querySelector('#view .today-head').scrollWidth <= document.querySelector('#view .today-head').clientWidth)).toBe(true);
  await page.click('#view .today-adds [data-add]');
  const add = await opened(page, 'Add someone');
  await add.locator('[name="name"]').fill('Rita Gomez');
  await expect(add.locator('[name="dream"]')).not.toBeChecked();
  await add.locator('[name="dream"]').check();
  await add.locator('[data-connect]').click();
  const rita = await opened(page, 'Rita Gomez');
  await expect(page.locator('#toast')).toContainText('Rita Gomez is in Rounds, and on your Dream list.');
  await expect(rita.locator('[data-kind][aria-pressed="true"]')).toHaveText('Say hello');
  await rita.locator('[data-done]').click();
  await doneNoSheet(page);
  await expect(doneWhat(page)).toHaveText(['Said hello to Rita Gomez']);
  // On the Dream list, once.
  await goTo(page, 'people');
  await page.click('#view .dream-link');
  await expect(page.locator('#view .dream-row')).toHaveCount(1);
  await expect(page.locator('#view .dream-row')).toContainText('Rita Gomez');
  expect(problems).toEqual([]);
  await ctx.close();
});

test('ADD alone: in Rounds, no connection and not on the Dream list', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openRounds(browser, testInfo, '/rounds/', eyeShoot);
  await page.click('#view .today-adds [data-add]');
  const add = await opened(page, 'Add someone');
  await add.locator('[name="name"]').fill('Bo Chen');
  await add.locator('[name="name"]').press('Enter');
  await expect(page.locator('#toast')).toHaveText('Bo Chen is in Rounds.');
  await expect(page.locator('.sheet')).toHaveCount(0);
  await goTo(page, 'people');
  await expect(page.locator('#view .person-card', { hasText: 'Bo Chen' })).toBeVisible();
  await expect(page.locator('#view .dream-link-line')).toHaveText("Who you'd love to make something with");
  expect(problems).toEqual([]);
  await ctx.close();
});

test('ADD + CONNECTION from People: their page, with the one sheet open on it', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await openRounds(browser, testInfo, '/rounds/#/people');
  await page.click('#view .list-head [data-add]');
  const add = await opened(page, 'Add someone');
  await add.locator('[name="name"]').fill('Dana Ortiz');
  await add.locator('[data-connect]').click();
  const move = await opened(page, 'Dana Ortiz');
  await expect(page.locator('#view .person-name')).toHaveText('Dana Ortiz');
  await move.locator('[data-done]').click();
  await doneNoSheet(page);
  await expect(page.locator('#view .so-far-row').first()).toContainText('Said hello');
  expect(problems).toEqual([]);
  await ctx.close();
});
