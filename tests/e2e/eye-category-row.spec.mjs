// The Category row (Starky, 5 Dec): a shoot's kind is the first row of The
// details on its page, in words, and tapping it opens the picker right there.
// Picking a kind saves it, and the form's own Category follows.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-category-seeded')) return;
  sessionStorage.setItem('eye-category-seeded', '1');
  const shoot = (id, category) => ({ id, title: `Shoot ${id}`, category, status: 'planning', date: '2026-12-20', startTime: '10:00', endTime: '12:00',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false });
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot('h1', 'headshot'), shoot('n1', '')], projects: [], journalEntries: [], frameworks: [] }));
}

const savedCategory = (page, id) => page.evaluate(i => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.find(s => s.id === i).category, id);

test('the Category row shows the kind and changes it in one tap', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=h1');
  const row = page.locator('#shootDetailRows .detail-row-pick').first(); // Category; Whose shoot is it? follows (18 Dec)
  await expect(row).toBeVisible();
  await expect(page.locator('#shootDetailRows .detail-row').first()).toHaveClass(/detail-row-pick/);
  await expect(row.locator('.detail-sum')).toHaveText('Headshot');
  await page.locator('#shootFrontCategory').selectOption('editorial');
  await expect(row.locator('.detail-sum')).toHaveText('Editorial');
  await expect(page.locator('#shootCategory')).toHaveValue('editorial');
  await expect.poll(() => savedCategory(page, 'h1')).toBe('editorial');
  expect(problems).toEqual([]);
});

test('a shoot with no kind yet asks for one on its row', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=n1');
  const row = page.locator('#shootDetailRows .detail-row-pick').first(); // Category; Whose shoot is it? follows (18 Dec)
  await expect(row.locator('.detail-sum')).toHaveText('Tap to pick');
  await expect(row.locator('.detail-dot')).not.toHaveClass(/filled/);
  await page.locator('#shootFrontCategory').selectOption('video');
  await expect(row.locator('.detail-sum')).toHaveText('Video');
  await expect.poll(() => savedCategory(page, 'n1')).toBe('video');
  expect(problems).toEqual([]);
});
