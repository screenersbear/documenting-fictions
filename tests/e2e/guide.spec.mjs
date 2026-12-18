// The guided layer (plan of 5 Dec): GUIDE ME in the shelf's Options (in the pencil sheet since 18 Dec) (on
// unless turned off), a next step after a hand-off (Rounds' PASSED TO REF:
// NEXT STEP and NOT NOW until either is pressed), and a WHY under a move's
// kind that unfolds where its note goes until Starky writes it.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { openRounds, opened, importCsv, doneNoSheet } from './_rounds.mjs';

async function addPerson(page, csv) {
  await importCsv(page, csv);
  const s = await opened(page, 'Import people');
  await s.locator('[data-add]').click();
  await expect(s).toHaveCount(0);
}
async function personPage(page, name) {
  await page.evaluate(() => { location.hash = '#/people'; });
  await page.locator('#view .person-card', { hasText: name }).click();
  await expect(page.locator('#view .person-name')).toHaveText(name);
}
// SHOOTING TOGETHER SOON? > YES on their page.
async function sayYes(page) {
  await page.click('#view .person-acts [data-yes]');
  await (await opened(page, 'Shooting together soon?')).locator('[data-key="yes"]').click();
}

test('GUIDE ME in Options: on until turned off, and kept', async ({ browser }, testInfo) => {
  const r = await freshPage(browser, testInfo, '/', { returning: true });
  const p = r.page;
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await expect.poll(() => p.evaluate(() => Number(getComputedStyle(document.getElementById('shelfBar')).opacity)), { timeout: 5000 }).toBe(1);
  await p.click('#optionsBtn');
  const sw = p.locator('.sheet.opts [data-guide]');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(p.locator('.sheet.opts #optGuideLabel')).toHaveText('Guide me');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  expect(await p.evaluate(() => localStorage.getItem('df-guide'))).toBe('off');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  expect(await p.evaluate(() => localStorage.getItem('df-guide'))).toBe('on');
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});

test.describe('Rounds, guided', () => {
  test('a yes passed to Ref is first a next step; NOT NOW leaves the card, quieter, for good', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openRounds(browser, testInfo);
    await addPerson(page, 'name,group,instagram\nDana Ortiz,prospect,@danaortiz.studio\n');
    await personPage(page, 'Dana Ortiz');
    await page.click('#view [data-move]');
    const move = await opened(page, 'Dana Ortiz');
    // The kind's why note: folded under WHY, saying where it goes.
    const why = move.locator('.one-why [data-why]');
    await expect(why).toHaveText('Why');
    await expect(move.locator('.one-why .df-why-text')).toBeHidden();
    await why.click();
    await expect(why).toHaveAttribute('aria-expanded', 'true');
    await expect(move.locator('.one-why .df-why-text')).toHaveText(/^Why note to write: Rounds, a move: /);
    await move.locator('[data-done]').click();
    await doneNoSheet(page);
    await sayYes(page);
    const card = page.locator('#view .passed-ref');
    await expect(card.locator('.df-next-label')).toHaveText('Next step');
    await expect(card.locator('.passed-ref-title')).toHaveText('Passed to Ref');
    await expect(card.locator('[data-next-later]')).toHaveText('Not now');
    await card.locator('[data-next-later]').click();
    await expect(card.locator('.df-next-label')).toHaveCount(0);
    await expect(card.locator('[data-next-later]')).toHaveCount(0);
    await expect(card.locator('.passed-ref-open')).toBeVisible();
    await page.reload();
    await expect(page.locator('#view .passed-ref-title')).toHaveText('Passed to Ref', { timeout: 8000 });
    await expect(page.locator('#view .passed-ref .df-next-label')).toHaveCount(0);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('with GUIDE ME off: no next step and no why', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await openRounds(browser, testInfo);
    await page.evaluate(() => localStorage.setItem('df-guide', 'off'));
    await addPerson(page, 'name,group,instagram\nAna Lima,prospect,@ana.lima\n');
    await personPage(page, 'Ana Lima');
    await page.click('#view [data-move]');
    const move = await opened(page, 'Ana Lima');
    await expect(move.locator('[data-why]')).toHaveCount(0);
    await move.locator('[data-done]').click();
    await doneNoSheet(page);
    await sayYes(page);
    await expect(page.locator('#view .passed-ref-title')).toHaveText('Passed to Ref');
    await expect(page.locator('#view .passed-ref .df-next-label')).toHaveCount(0);
    expect(problems).toEqual([]);
    await ctx.close();
  });
});
