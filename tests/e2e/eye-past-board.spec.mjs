// PAST MOOD BOARD (Starky, 7 Dec): planning a shoot with June, whom he's shot
// twice before, the mood board has PAST MOOD BOARD. Its card picks which of
// June's shoots to see, the board opens full size, and closing it comes back
// to the card. With one past shoot it opens straight away. Save image in the
// viewer's menu saves the picture as a file.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-past-board-seeded')) return;
  sessionStorage.setItem('eye-past-board-seeded', '1');
  const base = { category: 'headshot', startTime: '14:00', endTime: '16:30', location: { name: 'Studio', address: '' }, references: [], frameworkTags: [],
    moodboardComplete: false, teamRequired: 'no', teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false };
  const june = { id: 't1', name: 'June Park', socialHandles: [] };
  const shoots = [
    { ...base, id: 'old1', title: 'Rooftop portraits', status: 'delivered', date: '2025-06-02', talents: [june] },
    { ...base, id: 'old2', title: 'Diner scene', status: 'delivered', date: '2026-09-14', talents: [june] },
    { ...base, id: 'ana1', title: 'Ana at the pier', status: 'delivered', date: '2026-08-01', talents: [{ id: 't2', name: 'Ana Ruiz', socialHandles: [] }] },
    { ...base, id: 'now', title: 'Back with June', status: 'waiting_to_shoot', date: '2027-01-20', talents: [{ ...june, id: 't3' }] },
    { ...base, id: 'ana2', title: 'Ana again', status: 'waiting_to_shoot', date: '2027-01-22', talents: [{ id: 't4', name: 'Ana Ruiz', socialHandles: [] }] },
  ];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
// A mood board for each past shoot, in the phone's database.
// WebKit (the iphone project) swaps a download's spaces for underscores.
const saved = async (d) => (await d).suggestedFilename().replace(/_/g, ' ');
const boards = (page) => page.evaluate(() => new Promise((ok) => {
  const pic = (c) => { const cv = document.createElement('canvas'); cv.width = 300; cv.height = 400; const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 300, 400); return cv.toDataURL('image/jpeg', 0.8); };
  const req = indexedDB.open('starky-moodboards', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('images');
  req.onsuccess = () => {
    const t = req.result.transaction('images', 'readwrite');
    const s = t.objectStore('images');
    s.put([{ src: pic('#C98A57'), caption: 'Warm window light' }, { src: pic('#7FA79A'), caption: '' }], 'old1');
    s.put([{ src: pic('#313D45'), caption: '' }], 'old2');
    s.put([{ src: pic('#E0B04A'), caption: '' }], 'ana1');
    t.oncomplete = () => { req.result.close(); ok(); };
  };
}));
async function openBoard(page, id) {
  await page.goto(`/the-eye/?shoot=${id}`);
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="visualsHeading"]').first().click();
  await expect(page.locator('#addMoodboardPhotos')).toBeVisible();
}

test("a returning talent's past mood boards: pick a shoot, see its board, come back to the card, save a picture", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/the-eye/');
  await boards(page);
  await openBoard(page, 'now');
  const btn = page.locator('#pastMoodboardBtn');
  await expect(btn).toBeVisible();
  await expect(btn.locator('.big-btn-words')).toContainText('Past mood board');
  await expect(page.locator('#pastMoodboardWho')).toHaveText('from last time with June');
  await btn.click();
  const card = page.locator('#pastBoardOverlay');
  await expect(card).toBeVisible();
  await expect(page.locator('#pastBoardAsk')).toHaveText('Which shoot with June?');
  await expect(card.locator('.past-board-text b')).toHaveText(['Diner scene', 'Rooftop portraits']);
  await expect(card.locator('.past-board-text span')).toHaveText(['14 Sep 2026 · 1 picture', '2 Jun 2025 · 2 pictures']);
  await page.screenshot({ path: testInfo.outputPath('past-board-card.png') });
  await card.locator('.past-board-row').nth(1).click();
  const viewer = page.locator('#imageViewerOverlay');
  await expect(viewer).toBeVisible();
  await expect(page.locator('#imageViewerCaptionText')).toHaveText('Warm window light');
  // Someone else's board, shown here: Save image only, no cover or delete.
  await page.locator('#imageViewerMenuBtn').click();
  await expect(page.locator('#saveImageFromViewer')).toBeVisible();
  await expect(page.locator('#setProjectPhotoFromViewer')).toBeHidden();
  await expect(page.locator('#deleteImageFromViewer')).toBeHidden();
  const download = page.waitForEvent('download');
  await page.locator('#saveImageFromViewer').click();
  expect(await saved(download)).toBe('Rooftop portraits mood board 01.jpg');
  await page.locator('#closeImageViewer').click();
  await expect(viewer).toBeHidden();
  await expect(card).toBeVisible(); // back to the card, to pick another
  await card.locator('.past-board-row').first().click();
  await expect(viewer).toBeVisible();
  await page.locator('#closeImageViewer').click();
  await page.locator('#closePastBoardBtn').click();
  await expect(card).toBeHidden();

  // One past shoot with Ana: it opens straight away.
  await openBoard(page, 'ana2');
  await expect(page.locator('#pastMoodboardWho')).toHaveText('from last time with Ana');
  await page.locator('#pastMoodboardBtn').click();
  await expect(viewer).toBeVisible();
  await expect(card).toBeHidden();
  await page.locator('#closeImageViewer').click();

  // A shoot's own board: Save image sits with the cover and delete.
  await openBoard(page, 'old1');
  await expect(page.locator('#pastMoodboardBtn')).toBeHidden(); // nothing with June before it
  await page.locator('#moodboardGrid .moodboard-thumb img').nth(1).click();
  await page.locator('#imageViewerMenuBtn').click();
  await expect(page.locator('#setProjectPhotoFromViewer')).toBeVisible();
  await expect(page.locator('#deleteImageFromViewer')).toBeVisible();
  const own = page.waitForEvent('download');
  await page.locator('#saveImageFromViewer').click();
  expect(await saved(own)).toBe('June Park mood board 02.jpg'); // as SHARE names the board
  expect(problems).toEqual([]);
  await ctx.close();
});
