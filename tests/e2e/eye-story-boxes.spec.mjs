// The story boxes by kind of shoot (Starky, 1 Dec): a headshot gets one box,
// how they should come across, and no world-building; a wedding gets their
// story; publicity the role and the project; an editorial both story boxes;
// an event none. Hiding a box never clears what was in it.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-story-seeded')) return;
  sessionStorage.setItem('eye-story-seeded', '1');
  const shoot = (id, category) => ({ id, title: `A ${category}`, category, status: 'planning', date: '2026-12-20', startTime: '10:00', endTime: '12:00',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false,
    premise: 'An idea', character: 'Kept character', worldNotes: 'Kept world' });
  const shoots = [shoot('h1', 'headshot'), shoot('w1', 'wedding'), shoot('p1', 'publicity'), shoot('e1', 'editorial'), shoot('v1', 'event')];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [], frameworks: [] }));
}

const KINDS = [
  ['h1', 'How they should come across', null],
  ['w1', null, 'Their story'],
  ['p1', 'The role or persona', "The project's world"],
  ['e1', 'Character/Personality', 'World-building notes'],
  ['v1', null, null],
];

test('each kind of shoot shows only its own story boxes, under its own names', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  for (const [id, character, world] of KINDS) {
    await page.goto(`/the-eye/?shoot=${id}`);
    await expect(page.locator('#shootFront')).toBeVisible();
    await page.locator('#shootFront [data-page="directionHeading"]').first().click();
    const characterField = page.locator('#shootCharacterField');
    const worldField = page.locator('#shootWorldNotesField');
    if (character) {
      await expect(characterField).toBeVisible();
      await expect(page.locator('#shootCharacterLabelText')).toHaveText(character);
    } else await expect(characterField).toBeHidden();
    if (world) {
      await expect(worldField).toBeVisible();
      await expect(page.locator('#shootWorldNotesLabelText')).toHaveText(world);
    } else await expect(worldField).toBeHidden();
    // Hidden, never cleared.
    await expect(page.locator('#shootCharacter')).toHaveValue('Kept character');
    await expect(page.locator('#shootWorldNotes')).toHaveValue('Kept world');
  }
  expect(problems).toEqual([]);
});
