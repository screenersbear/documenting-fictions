// The @ in social handle fields (Starky, 18 Dec 2026): in every notebook a
// handle field starts with an @ that can't be deleted, so only the handle is
// typed. (Rounds' own handle boxes: rounds-handle.spec.mjs.)
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { onShelf, seed as seedPeople } from './_people.mjs';

function seed() {
  const shoot = { id: 'h1', title: 'Portfolio day', category: 'portfolio_building', status: 'planning', date: '2030-01-09', startTime: '14:00', endTime: '16:30',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'yes',
    talents: [{ id: 't1', name: 'June Park', socialHandles: [{ platform: 'instagram', handle: 'junepark.jpg' }] }], teamMembers: [],
    shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false };
  if (!localStorage.getItem('dailies_state_v1')) localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot], projects: [], journalEntries: [] }));
}

// Deletes everything in a field the ways a person would, and checks the @ stays.
async function cannotDeleteAt(page, input) {
  await input.click();
  await input.press('End');
  for (let i = 0; i < 30; i++) await input.press('Backspace');
  await expect(input).toHaveValue('@');
  await input.press('ControlOrMeta+a');
  await input.press('Delete');
  await expect(input).toHaveValue('@');
  // The cursor stays after the @, so typing goes behind it.
  await input.press('Home');
  await input.pressSequentially('iryna');
  await expect(input).toHaveValue('@iryna');
  // Typed with its own @, or a space: one @, no space.
  await input.fill('');
  await expect(input).toHaveValue('@');
  await input.press('End');
  await input.pressSequentially('@iryna hmua');
  await expect(input).toHaveValue('@irynahmua');
  expect(await input.evaluate((i) => i.selectionStart)).toBe(10);
}

test("The Eye: a team member's handle starts with an @ that stays; saved without the lone @", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/the-eye/?shoot=h1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootDetailRows [data-page="teamHeading"]').click();
  await page.locator('#addTeamMemberBtn').click();
  const team = page.locator('#teamMemberModalOverlay');
  await expect(team).toBeVisible();
  const input = team.locator('#teamMemberModalSocialInput');
  await expect(input).toHaveValue('@');
  await cannotDeleteAt(page, input);
  // A pasted profile link is just its handle.
  await input.fill('https://www.instagram.com/iryna.hmua/?igsh=abc');
  await expect(input).toHaveValue('@iryna.hmua');
  await team.locator('#teamMemberModalNameInput').fill('Iryna V.');
  await team.locator('#saveTeamMemberModalBtn').click();
  await expect(team).toBeHidden();
  await expect(page.getByText('Instagram: @iryna.hmua')).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0].teamMembers.map((m) => m.socialHandle))).toEqual(['@iryna.hmua']);
  await page.goto('/the-eye/?shoot=h1');
  await page.locator('#shootFrontCards [data-page="basicInfoHeading"]').first().click();
  await page.locator('#addTalentBtn').click();
  const talent = page.locator('#talentModalOverlay');
  await expect(talent).toBeVisible();
  await talent.locator('#talentModalAddHandleBtn').click();
  const handle = talent.locator('.social-handle-input').last();
  await expect(handle).toHaveValue('@');
  await cannotDeleteAt(page, handle);
  expect(problems).toEqual([]);
  await ctx.close();
});

test("The shelf: a person's Instagram and TikTok start with an @ that stays; only the @ is nothing typed", async ({ browser }, testInfo) => {
  const r = await onShelf(browser, testInfo);
  const p = r.page;
  const ids = await seedPeople(p);
  await p.goto(`/?person=${ids.leo}`);
  await p.locator('.person-page [data-more], [data-more]').first().click();
  const sheet = p.locator('.person-edit');
  await expect(sheet).toBeVisible();
  for (const k of ['instagram', 'tiktok']) await expect(sheet.locator(`[name="${k}"]`)).toHaveValue('@');
  await cannotDeleteAt(p, sheet.locator('[name="tiktok"]'));
  await sheet.locator('[name="tiktok"]').fill('');
  await sheet.locator('[name="name"]').fill('');
  await sheet.locator('[type="submit"]').click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[name="name"]')).toBeFocused();
  await sheet.locator('[data-close]').click();
  expect(r.problems).toEqual([]);
  await r.ctx.close();
});
