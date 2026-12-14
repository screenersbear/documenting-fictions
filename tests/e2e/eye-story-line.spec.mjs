// Every shoot starts with a story (Starky, 11 Dec): each shoot, of any kind,
// has The story (one line: who is this person, and what just happened?) and
// a Brief for the second shooter at the top of Direction. The story shows on
// the shoot's row and under its name in Shoot mode; an empty one shows
// nothing.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed(today) {
  if (sessionStorage.getItem('eye-story-line-seeded')) return;
  sessionStorage.setItem('eye-story-line-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  const shoot = (id, title, category, extra) => ({ id, title, category, status: 'waiting_to_shoot', date: today, startTime: '00:00', endTime: '23:59',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, ...extra });
  const shoots = [
    shoot('s1', 'Commencement', 'event', { story: 'Steve, minutes before\nthe speech he rewrote last night' }),
    shoot('s2', 'Maya headshots', 'headshot'),
  ];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [], frameworks: [] }));
}

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test('the story shows on the row and in Shoot mode; both prompts are on every kind of shoot', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed, todayStr());
  await page.goto('/the-eye/');
  await page.locator('.tab[data-view="shoots"]').click();
  const row = page.locator('#view-shoots .shoot-row', { hasText: 'Commencement' }).first();
  await expect(row.locator('.shoot-row-story')).toHaveText('“Steve, minutes before the speech he rewrote last night”');
  // No story, no line.
  await expect(page.locator('#view-shoots .shoot-row', { hasText: 'Maya headshots' }).locator('.shoot-row-story')).toHaveCount(0);

  // An event has no concept, but it has the story and the brief.
  await page.goto('/the-eye/?shoot=s1');
  await page.locator('#shootFront [data-page="directionHeading"]').first().click();
  await expect(page.locator('#shootStoryField')).toBeVisible();
  await expect(page.locator('#shootSecondBriefField')).toBeVisible();
  await expect(page.locator('#shootPremiseField')).toBeHidden();
  await page.locator('#shootSecondBrief').click();
  await expect(page.locator('#expandFieldTitle')).toHaveText('Brief for the second shooter');
  await page.locator('#expandFieldTextarea').fill('Low angles from the side aisle; proud and nervous.');
  await page.locator('#expandFieldOkBtn').click();
  await expect(page.locator('#shootSecondBrief')).toHaveValue('Low angles from the side aisle; proud and nervous.');

  // Shoot mode: the story under the name, and the brief in Direction's review.
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootNextBtn')).toHaveText('Shoot mode');
  await page.locator('#shootNextBtn').click();
  await expect(page.locator('#shootModeStory')).toHaveText('“Steve, minutes before the speech he rewrote last night”');
  await page.locator('#shootModeReviewDirectionBtn').click();
  await expect(page.locator('#shootModeReviewBody')).toContainText('Brief for the second shooter');
  await expect(page.locator('#shootModeReviewBody')).toContainText('Low angles from the side aisle; proud and nervous.');
  expect(problems).toEqual([]);
});

test('a shoot with no story shows no story line in Shoot mode, and one written there shows at once', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed, todayStr());
  await page.goto('/the-eye/?shoot=s2');
  await page.locator('#shootNextBtn').click();
  await expect(page.locator('#shootModeOverlay')).toBeVisible();
  await expect(page.locator('#shootModeStory')).toBeHidden();
  await page.locator('#shootModeReviewDirectionBtn').click();
  await page.locator('#shootModeReviewBody .shoot-mode-review-field', { hasText: 'The story' }).click();
  await page.locator('#expandFieldTextarea').fill('Maya, the morning after her first callback');
  await page.locator('#expandFieldOkBtn').click();
  await expect(page.locator('#shootModeStory')).toHaveText('“Maya, the morning after her first callback”');
  expect(problems).toEqual([]);
});

test("the story shows on Overview's Next shoot card too", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed, todayStr());
  await page.goto('/the-eye/');
  await expect(page.locator('#nextShootCard .next-shoot-story')).toHaveText('“Steve, minutes before the speech he rewrote last night”');
  expect(problems).toEqual([]);
});
