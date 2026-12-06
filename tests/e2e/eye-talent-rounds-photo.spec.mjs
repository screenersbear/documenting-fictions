// A talent's photo from Rounds (Starky, 6 Dec): someone added in Rounds
// with a profile picture, who later becomes a shoot's talent, has that
// picture as their talent photo already. (Who matches whom is unit tested:
// tests/unit/the-eye/rounds-match.)
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-rounds-photo-seeded')) return;
  sessionStorage.setItem('eye-rounds-photo-seeded', '1');
  const shoot = { id: 's1', title: 'Window light', category: 'editorial', status: 'planning', date: '2027-01-20', startTime: '10:00', endTime: '12:00',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false };
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [shoot], projects: [], journalEntries: [], frameworks: [] }));
}

// Rae in Rounds, with a photo added there; Sam with none.
const roundsWithRae = (page) => page.evaluate(() => new Promise((ok) => {
  const c = document.createElement('canvas'); c.width = 120; c.height = 150;
  const g = c.getContext('2d'); g.fillStyle = '#C98A57'; g.fillRect(0, 0, 120, 150);
  c.toBlob(async (blob) => {
    const bytes = await blob.arrayBuffer();
    const req = indexedDB.open('rounds', 2);
    req.onupgradeneeded = () => {
      for (const [s, k] of Object.entries({ people: 'id', moves: 'id', photos: 'id', messages: 'kind', settings: 'key', passed: 'id', tombstones: 'id' })) req.result.createObjectStore(s, { keyPath: k });
    };
    req.onsuccess = () => {
      const t = req.result.transaction(['people', 'photos'], 'readwrite');
      t.objectStore('people').put({ id: 'r1', name: 'Rae Kim', instagram: 'rae.kim' });
      t.objectStore('people').put({ id: 'r2', name: 'Sam Lee', instagram: '' });
      t.objectStore('photos').put({ id: 'r1', bytes, type: 'image/jpeg' });
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }, 'image/jpeg', 0.8);
}));

test('a talent added in Rounds with a photo has it as their talent photo', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await roundsWithRae(page);
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootDetailRows [data-page="basicInfoHeading"]').first().click();
  await page.locator('#addTalentBtn').click();
  await expect(page.locator('#talentModalOverlay')).toBeVisible();
  const photo = page.locator('#talentModalPhotoWrap img');
  // Someone with no photo in Rounds: none.
  await page.locator('#talentModalNameInput').fill('Sam Lee');
  await page.waitForTimeout(600);
  await expect(photo).toHaveCount(0);
  // Rae: hers, however her name is typed.
  await page.locator('#talentModalNameInput').fill('rae kim');
  await expect(photo).toHaveAttribute('src', /^data:image\/jpeg/);
  await page.locator('#saveTalentModalBtn').click();
  await expect(page.locator('#talentsList .talent-summary-photo')).toHaveAttribute('src', /^data:image\/jpeg/);
  // Kept with the shoot: there after the page is opened again.
  await page.waitForTimeout(800);
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootFrontCards .front-talent-photo img')).toHaveAttribute('src', /^data:image\/jpeg/);
  expect(problems).toEqual([]);
  await ctx.close();
});
