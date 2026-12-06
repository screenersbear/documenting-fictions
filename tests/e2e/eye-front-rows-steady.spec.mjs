// A shoot that's just opened draws its front twice (before and after its
// photos). Rows swapped for the same rows under a finger swallow the tap
// (GitHub's nightly run, 5 Dec: Direction tapped, the front stayed), so only
// the rows that changed are written again.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-rows-seeded')) return;
  sessionStorage.setItem('eye-rows-seeded', '1');
  const shoot = { id: 'r1', title: 'Rows', category: 'editorial', status: 'planning', date: '2026-12-20', startTime: '10:00', endTime: '12:00',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, premise: 'An idea' };
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot], projects: [], journalEntries: [], frameworks: [] }));
}

function countRowWrites() {
  window.__rowWrites = 0;
  new MutationObserver((_, watcher) => {
    const box = document.getElementById('shootDetailRows');
    if (!box) return;
    watcher.disconnect();
    new MutationObserver(() => { window.__rowWrites++; }).observe(box, { childList: true });
  }).observe(document, { childList: true, subtree: true });
}

test('a shoot just opened writes its detail rows once, so a quick tap on one goes through', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await ctx.addInitScript(countRowWrites);
  await page.goto('/the-eye/?shoot=r1');
  await expect(page.locator('#shootFront [data-page="directionHeading"]')).toBeVisible();
  const first = await page.evaluateHandle(() => document.querySelector('#shootFront [data-page="logisticsHeading"]'));
  // Both draws (before and after the photos) are done well within this.
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__rowWrites)).toBe(1);
  // The very row that was there first is still the one on the page.
  expect(await first.evaluate((el) => el === document.querySelector('#shootFront [data-page="logisticsHeading"]'))).toBe(true);
  // The tap goes through. (A change still rewrites them: eye-category-row.spec.mjs.)
  await page.locator('#shootFront [data-page="directionHeading"]').click();
  await expect(page.locator('#shootPremise')).toBeVisible();
  expect(problems).toEqual([]);
});
