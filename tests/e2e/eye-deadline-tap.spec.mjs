// An empty date field keeps its full height (Starky, 2 Dec: on his iPhone,
// iOS 26, tapping to add a deadline did nothing). iOS draws an empty date
// field with nothing in it, so a field with no box (the Logistics page's
// writing-on-a-line look) shrank to a sliver under its label, too thin to
// tap. Every date field now holds at least one line of writing, empty or not
// (styles/date-fields.css), on all three ways to add a deadline: the
// Logistics page, the Add deadline? prompt and the ⋯ menu's Change deadline.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-deadline-seeded')) return;
  sessionStorage.setItem('eye-deadline-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  const shoot = { id: 'd1', title: 'Rooftop', category: 'headshot', status: 'captured', date: '2026-11-07', startTime: '14:00', endTime: '16:30',
    location: { name: 'Rooftop', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', teamMembers: [],
    shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, talents: [] };
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot], projects: [], journalEntries: [] }));
}

// The least height the field keeps, whatever's in it (px).
const keeps = (page, id) => page.evaluate((i) => parseFloat(getComputedStyle(document.getElementById(i)).minHeight) || 0, id);

test('every way to add a deadline has a date field tall enough to tap, even empty', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=d1');
  await expect(page.locator('#shootFront')).toBeVisible();
  // The Logistics page: Deadline is empty, Shoot date isn't, and both are as tall.
  await page.locator('#shootFront [data-page="logisticsHeading"]').first().click();
  const deadline = page.locator('#shootDeadline');
  await expect(deadline).toBeVisible();
  await expect(deadline).toHaveValue('');
  expect(await keeps(page, 'shootDeadline')).toBeGreaterThanOrEqual(24);
  expect(await keeps(page, 'shootDate')).toBeGreaterThanOrEqual(24);
  await deadline.fill('2026-12-20');
  await expect(deadline).toHaveValue('2026-12-20');
  // The other two fields, measured where they live.
  expect(await keeps(page, 'deadlinePromptDateInput')).toBeGreaterThanOrEqual(24);
  expect(await keeps(page, 'shootDeadlineRenameInput')).toBeGreaterThanOrEqual(24);
  expect(problems).toEqual([]);
});
