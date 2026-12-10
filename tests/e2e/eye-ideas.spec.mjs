// Ideas in The Eye (Starky, 10 Dec): IDEAS beside + Add shot shows the
// ideas kept in Ref; Add puts one on the shot list, marked as coming from
// it; checking that shot keeps it as tried on the shoot; after a batch of
// finals, the app asks whether any were an example of it, and Yes picks
// which. Ref then shows the shoot and the example on the idea.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-ideas-seeded')) return;
  sessionStorage.setItem('eye-ideas-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  const shoots = [{ id: 'p1', title: 'Rooftop portraits', category: 'headshot', status: 'delivered', date: '2026-11-07', startTime: '14:00', endTime: '16:30',
    location: { name: 'Rooftop', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [], teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false }];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [], frameworks: [] }));
}
async function photos(page) {
  const urls = await page.evaluate(() => ['#C98A57', '#7FA79A'].map((c) => {
    const cv = document.createElement('canvas');
    cv.width = 400; cv.height = 500;
    const x = cv.getContext('2d');
    x.fillStyle = c; x.fillRect(0, 0, 400, 500);
    return cv.toDataURL('image/jpeg', 0.8);
  }));
  return urls.map((u, i) => ({ name: `final-${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(u.split(',')[1], 'base64') }));
}
const refStore = (page, store) => page.evaluate((name) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const g = req.result.transaction(name).objectStore(name).getAll(); g.onsuccess = () => { ok(g.result); req.result.close(); }; };
}), store);
const finals = (page) => page.evaluate(() => new Promise((ok) => {
  const req = indexedDB.open('starky-moodboards');
  req.onsuccess = () => { const g = req.result.transaction('images').objectStore('images').get('p1__final'); g.onsuccess = () => { ok(g.result); req.result.close(); }; };
}));

test('an idea from Ref goes on the shot list, is tried, and a final becomes its example', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/ref/#/ideas', { returning: true });
  await ctx.addInitScript(seed);
  await expect.poll(() => refStore(page, 'ideas').then((f) => Array.isArray(f))).toBe(true);
  await page.evaluate(() => new Promise((ok) => {
    const req = indexedDB.open('ref-notebook');
    req.onsuccess = () => {
      const t = req.result.transaction('ideas', 'readwrite');
      t.objectStore('ideas').put({ id: 'i1', name: 'Mirror on the floor', kind: 'prop', note: 'Low angle, sky in it', photoIds: [], boardIds: [], putAway: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' });
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }));

  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="shotListHeading"]').first().click();
  await page.locator('#shotIdeasBtn').click();
  const sheet = page.locator('#ideasSheetOverlay');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('.ideas-sheet-name')).toContainText('Mirror on the floor');
  await expect(sheet.locator('.ideas-sheet-kind')).toHaveText('Prop');
  await expect(sheet.locator('.ideas-sheet-note')).toHaveText('Low angle, sky in it');
  await sheet.locator('[data-add-idea="i1"]').click();
  await expect(sheet.locator('.ideas-sheet-on')).toHaveText('On the shot list');
  await page.locator('#ideasSheetDone').click();
  const row = page.locator('#shotListItems .shot-list-row');
  await expect(row).toHaveCount(1);
  await expect(row.locator('.shot-idea-mark')).toHaveCount(1);
  await expect(row.locator('.shot-text')).toHaveValue('Mirror on the floor');

  await row.locator('.shot-check').check();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots[0].triedIdeas?.map((t) => t.id))).toEqual(['i1']);

  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="postShootHeading"]').first().click();
  await page.locator('#finalImagesFileInput').setInputFiles(await photos(page));
  await expect(page.locator('#finalsRefOverlay')).toBeVisible();
  await page.locator('#finalsRefLater').click();
  await expect(page.locator('#appConfirmTitle')).toHaveText('Were any of these an example of Mirror on the floor?');
  await page.waitForTimeout(500); // the card ignores a tap in its first moments
  await page.locator('#appConfirmOkBtn').click();
  const pick = page.locator('#ideaExamplesOverlay');
  await expect(pick).toBeVisible();
  await expect(pick.locator('#ideaExamplesMark')).toBeDisabled();
  await pick.locator('[data-pick="1"]').click();
  await expect(pick.locator('#ideaExamplesMark')).toHaveText('Mark as example');
  await pick.locator('#ideaExamplesMark').click();
  await expect(pick).toBeHidden();
  await expect.poll(async () => (await finals(page)).map((f) => f.ideaIds || [])).toEqual([[], ['i1']]);

  await page.goto('/ref/#/idea/i1');
  await expect(page.locator('.idea-tried li')).toContainText('Rooftop portraits');
  await expect(page.locator('[data-examples] img')).toHaveCount(1);
  await ctx.close();
});
