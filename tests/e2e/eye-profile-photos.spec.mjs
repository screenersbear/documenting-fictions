// New profile picture? (Starky, 2 Dec and 23 Dec): each time final images are
// added, after they're tagged, a sheet asks about everyone on the shoot.
// Tapping a new final opens the usual crop; its Save puts the photo on that
// person on every shoot they're on, and the sheet moves to the next person.
// (Who's asked and which copies change is unit tested:
// tests/unit/the-eye/profile-photos.)
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

function seed() {
  if (sessionStorage.getItem('eye-profile-seeded')) return;
  sessionStorage.setItem('eye-profile-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  const shoot = (o) => ({ category: 'headshot', status: 'delivered', date: '2026-11-07', startTime: '14:00', endTime: '16:30', location: { name: 'Rooftop', address: '' },
    references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', teamMembers: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, ...o });
  const shoots = [
    shoot({ id: 'p1', title: 'Rooftop portraits', talents: [{ id: 't1', name: 'June Park', socialHandles: [] }, { id: 't2', name: 'Leo Grant', socialHandles: [] }] }),
    shoot({ id: 'p0', title: 'Older shoot', date: '2026-10-01', talents: [{ id: 'o1', name: 'June Park', socialHandles: [] }] }),
  ];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
async function photos(page, colours) {
  const urls = await page.evaluate((cs) => cs.map((c) => {
    const cv = document.createElement('canvas');
    cv.width = 400; cv.height = 500;
    const x = cv.getContext('2d');
    x.fillStyle = c; x.fillRect(0, 0, 400, 500);
    return cv.toDataURL('image/jpeg', 0.8);
  }), colours);
  return urls.map((u, i) => ({ name: `final-${i + 1}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(u.split(',')[1], 'base64') }));
}
// Each shoot's people and whether a photo is stored for them (talent photos
// live in IndexedDB, under shootId__talent_talentId; data/photo-store.js).
const talents = (page) => page.evaluate(() => new Promise((ok) => {
  const shoots = JSON.parse(localStorage.getItem('dailies_state_v1')).shoots;
  const req = indexedDB.open('starky-moodboards', 1);
  req.onsuccess = () => {
    const store = req.result.transaction('images').objectStore('images');
    Promise.all(shoots.map((s) => Promise.all(s.talents.map((t) => new Promise((done) => {
      const g = store.get(`${s.id}__talent_${t.id}`);
      g.onsuccess = () => done([t.name, !!(g.result && g.result[0] && g.result[0].src)]);
    }))))).then((out) => { req.result.close(); ok(out); });
  };
}));

test('after the finals are tagged: pick a new final for each person, crop it, and it is their photo everywhere', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await page.locator('#shootFront [data-page="postShootHeading"]').first().click();
  await page.locator('#finalImagesFileInput').setInputFiles(await photos(page, ['#C98A57', '#7FA79A']));
  // Tagging first: the Ref sheet, and nothing else yet.
  const ref = page.locator('#finalsRefOverlay');
  const sheet = page.locator('#profilePhotosOverlay');
  await expect(ref).toBeVisible();
  await expect(sheet).toBeHidden();
  await ref.locator('#finalsRefLater').click();
  // Then, once: everyone on the shoot .
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('#profilePhotosTitle')).toHaveText('New profile picture?');
  await expect(sheet.locator('[data-person]')).toHaveText(['June Park', 'Leo Grant']);
  await expect(sheet.locator('[data-person="0"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('#profilePhotosLine')).toHaveText("Would you like to make one of the images the new profile picture for June Park?");
  await expect(sheet.locator('[data-final]')).toHaveCount(2);
  await expect(sheet.locator('#profilePhotosDone')).toHaveText('Not now');
  await page.waitForTimeout(450); // the sheet takes no taps in its first moment
  // Leo first: tapping a person picks them.
  await sheet.locator('[data-person="1"]').click();
  await expect(sheet.locator('#profilePhotosLine')).toHaveText("Would you like to make one of the images the new profile picture for Leo Grant?");
  // A final opens the usual crop; closing it changes nothing.
  await sheet.locator('[data-final="1"]').click();
  await expect(page.locator('#projectPhotoCropOverlay')).toBeVisible();
  await expect(page.locator('#cropModalTitle')).toHaveText('Crop talent photo');
  await page.click('#cropCloseBtn');
  await expect(sheet).toBeVisible();
  expect(await talents(page)).toEqual([[['June Park', false], ['Leo Grant', false]], [['June Park', false]]]);
  await sheet.locator('[data-final="1"]').click();
  await page.click('#cropConfirmBtn');
  await expect(page.locator('#toast')).toContainText("Leo Grant's photo is updated.");
  // On to the next person not done; Leo has his photo and a tick.
  await expect(sheet.locator('[data-person="0"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet.locator('[data-person="1"] img')).toHaveCount(1);
  await expect(sheet.locator('[data-person="1"] svg')).toHaveCount(1);
  await expect(sheet.locator('#profilePhotosDone')).toHaveText('Done');
  await sheet.locator('[data-final="0"]').click();
  await page.click('#cropConfirmBtn');
  // Everyone done: the sheet closes. June's photo is on her older shoot too.
  await expect(sheet).toBeHidden();
  await expect.poll(() => talents(page)).toEqual([[['June Park', true], ['Leo Grant', true]], [['June Park', true]]]);
  // And kept after a reload.
  await page.reload();
  await expect.poll(() => talents(page)).toEqual([[['June Park', true], ['Leo Grant', true]], [['June Park', true]]]);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('everyone on the shoot is asked about, even with their tag off, and from More too once some are sent', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=p1');
  await page.locator('#shootFront [data-page="postShootHeading"]').first().click();
  await page.locator('#finalImagesFileInput').setInputFiles(await photos(page, ['#C98A57']));
  const ref = page.locator('#finalsRefOverlay');
  const sheet = page.locator('#profilePhotosOverlay');
  await ref.locator('[data-pick="0"]').click();
  await ref.locator('.finals-ref-tag', { hasText: 'Leo Grant' }).click();
  await ref.locator('#finalsRefSend').click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-person]')).toHaveText(['June Park', 'Leo Grant']);
  await page.waitForTimeout(450); // the sheet takes no taps in its first moment
  await sheet.locator('#profilePhotosDone').click();
  await expect(sheet).toBeHidden();
  // From the shoot's More: nothing sent, nothing asked; sent, it asks.
  const more = async () => { await page.locator('#shootBandMore').click(); await page.locator('#shootMoreFinalsRefBtn').click(); };
  await more();
  await ref.locator('#finalsRefLater').click();
  await expect(ref).toBeHidden();
  await expect(sheet).toBeHidden();
  await more();
  await ref.locator('[data-pick="0"]').click();
  await ref.locator('#finalsRefSend').click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-person]')).toHaveText(['June Park', 'Leo Grant']);
  await ctx.close();
});

// Send to Ref and Not now are in the same place on the two sheets, so the
// second tap of a double tap closed the question before it was seen
// (Starky asked for it again on 7 and 23 Dec).
test('a double tap on Send to Ref leaves the question up', async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=p1');
  await page.locator('#shootFront [data-page="postShootHeading"]').first().click();
  await page.locator('#finalImagesFileInput').setInputFiles(await photos(page, ['#C98A57']));
  await page.locator('#finalsRefOverlay [data-pick="0"]').click();
  const box = await page.locator('#finalsRefSend').boundingBox();
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2, { delay: 60 });
  await page.waitForTimeout(600);
  const sheet = page.locator('#profilePhotosOverlay');
  await expect(sheet).toBeVisible();
  await sheet.locator('#profilePhotosDone').click();
  await expect(sheet).toBeHidden();
  await ctx.close();
});

// Every batch of finals gives the shoot a new cover, the first of the batch
// (Starky, 7 Dec), even when it had one already.
const cover = (page) => page.evaluate(() => new Promise((ok) => {
  const req = indexedDB.open('starky-moodboards', 1);
  req.onsuccess = () => {
    const g = req.result.transaction('images').objectStore('images').get('p1__cover');
    g.onsuccess = () => { req.result.close(); const v = g.result && g.result[0]; ok(v ? (typeof v === 'string' ? v : v.src) : ''); };
  };
}));
const colourOf = (page, src) => page.evaluate((s) => new Promise((ok) => {
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
    const [r, g, b] = x.getImageData(Math.floor(img.width / 2), Math.floor(img.height / 2), 1, 1).data;
    ok(r > g && r > b ? 'red' : b > r && b > g ? 'blue' : 'other');
  };
  img.src = s;
}), src);

test('each batch of finals makes the first of them the shoot\'s cover', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=p1');
  await page.locator('#shootFront [data-page="postShootHeading"]').first().click();
  const ref = page.locator('#finalsRefOverlay');
  const sheet = page.locator('#profilePhotosOverlay');
  const closeSheets = async () => {
    await expect(ref).toBeVisible();
    await ref.locator('#finalsRefLater').click();
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(450); // the sheet takes no taps in its first moment
    await sheet.locator('#profilePhotosDone').click();
  };
  await page.locator('#finalImagesFileInput').setInputFiles(await photos(page, ['#D01010', '#10D010']));
  await closeSheets();
  await expect.poll(async () => colourOf(page, await cover(page))).toBe('red');
  await page.locator('#finalImagesFileInput').setInputFiles(await photos(page, ['#1010D0']));
  await closeSheets();
  await expect.poll(async () => colourOf(page, await cover(page))).toBe('blue');
  expect(problems).toEqual([]);
  await ctx.close();
});
