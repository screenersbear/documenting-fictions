// The foot of a part of a shoot (Starky, 18 Dec): PREVIOUS and NEXT go to the
// part before and after it, in The details' order, as well as the next step
// button in the bar. None on the front page.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-part-steps-seeded')) return;
  sessionStorage.setItem('eye-part-steps-seeded', '1');
  const shoot = (id, status) => ({ id, title: `Shoot ${id}`, category: 'headshot', status, date: '2026-12-20', startTime: '10:00', endTime: '12:00',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false });
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot('p1', 'planning'), shoot('d1', 'delivered')], projects: [], journalEntries: [], frameworks: [] }));
}

test('a part of a shoot leads on to the parts either side of it', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=p1');
  const steps = page.locator('#shootPartSteps');
  const prev = page.locator('#shootPartPrev');
  const next = page.locator('#shootPartNext');
  await expect(page.locator('#shootDetailRows [data-page="logisticsHeading"]').first()).toBeVisible();
  await expect(steps).toBeHidden();

  await page.locator('#shootDetailRows [data-page="logisticsHeading"]').first().click();
  await expect(page.locator('#logisticsHeading')).toBeVisible();
  await expect(prev).toBeHidden();
  await expect(next).toBeVisible();
  await expect(next.locator('.part-step-name')).toHaveText('Talent');

  await next.click();
  await expect(page.locator('#basicInfoHeading')).toBeVisible();
  await expect(page.locator('#logisticsHeading')).toBeHidden();
  await expect(prev.locator('.part-step-name')).toHaveText('Logistics');
  await expect(next.locator('.part-step-name')).toHaveText('Team');

  await next.click();
  await expect(page.locator('#teamHeading')).toBeVisible();
  await prev.click();
  await expect(page.locator('#basicInfoHeading')).toBeVisible();

  // The last part before it's shot is the shot list: nothing after it.
  for (let i = 0; i < 4; i++) await next.click();
  await expect(page.locator('#shotListHeading')).toBeVisible();
  await expect(next).toBeHidden();
  await expect(prev.locator('.part-step-name')).toHaveText('Mood board');

  // Back to the front page: no links there.
  await page.locator('#shootBandBack').click();
  await expect(page.locator('#shootFront')).toBeVisible();
  await expect(steps).toBeHidden();
  expect(problems).toEqual([]);
});

test('once shot, the shot list leads on to the final images', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=d1');
  await page.locator('#shootDetailRows [data-page="shotListHeading"]').first().click();
  await expect(page.locator('#shotListHeading')).toBeVisible();
  const next = page.locator('#shootPartNext');
  await expect(next.locator('.part-step-name')).toHaveText('Final images');
  await next.click();
  await expect(page.locator('#postShootHeading')).toBeVisible();
  await expect(next).toBeHidden();
  await expect(page.locator('#shootPartPrev .part-step-name')).toHaveText('Shot list');
  expect(problems).toEqual([]);
});
