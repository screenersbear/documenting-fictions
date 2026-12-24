// Adding photos to a layout says what's happening from the moment the
// picker opens until they're in, and a new layout asks for its photos after
// its template (Starky, 24 Dec: "hitting the check wont add them to the
// layout ... they did add but never got a confirmation").
import { test, expect, chromium } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

// Playwright's WebKit can't keep a photo, so on the iPhone project these run
// in Chromium made to look like that iPhone, as layouts-auto-fill does.
async function open(browser, testInfo) {
  const own = browser.browserType().name() === 'webkit' ? await chromium.launch() : null;
  const opened = await freshPage(own || browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  const close = async () => { await opened.ctx.close(); if (own) await own.close(); };
  await opened.page.setViewportSize({ width: 390, height: 664 });
  return { ...opened, close };
}

// The New layout guide, up to its Photos step.
async function toTitleStep(page, template) {
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await page.waitForTimeout(500); // a sheet ignores taps for its first 450ms
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await page.locator('.tpl-pick-btn', { hasText: template }).click();
  await expect(page.locator('[data-next]')).toHaveText('Next: Title');
  await page.locator('[data-next]').click();
  await expect(page.locator('.sheet-guide .page-title')).toHaveText('Title');
}
async function toPhotosStep(page, template) {
  await toTitleStep(page, template);
  await page.locator('[data-skip-title]').click();
  await expect(page.locator('.sheet-guide .page-title')).toHaveText('Photos');
  await expect(page.locator('[data-next]')).toHaveText('Choose photos');
}

async function pictures(page, n) {
  const urls = await page.evaluate((n) => Array.from({ length: n }, (_, i) => {
    const c = document.createElement('canvas');
    c.width = 60; c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = `hsl(${i * 47} 60% 55%)`;
    g.fillRect(0, 0, 60, 80);
    return c.toDataURL('image/jpeg', 0.8);
  }), n);
  return urls.map((u, i) => ({ name: `p${i}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(u.split(',')[1], 'base64') }));
}
const choosing = async (page, act) => (await Promise.all([page.waitForEvent('filechooser'), act()]))[0];
const placed = (page) => page.evaluate(() => window.__editor.p.frames.filter((f) => f.photoId).length);

test('Layouts: a new layout asks for its photos after the template, and they fill it', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo);
  await toPhotosStep(page, 'White border');
  await expect(page.locator('.photos-for')).toContainText('3 slides, 3 boxes.');
  const files = await pictures(page, 3);
  const chooser = await choosing(page, () => page.locator('[data-next]').click());
  expect(chooser.isMultiple()).toBe(true);
  await expect(page.locator('#toast')).toContainText('Waiting for your photos');
  await chooser.setFiles(files);
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('#toast')).toHaveText('3 photos added.');
  await expect(page.locator('.sheet-overlay')).toHaveCount(0);
  expect(await placed(page)).toBe(3);
  await expect(page.locator('.tray-item')).toHaveCount(3);
  // Kept: still there when the page is loaded again.
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator('.tray-item')).toHaveCount(3);
  expect(await placed(page)).toBe(3);
  expect(problems).toEqual([]);
  await close();
});

test('Layouts: closing the picker leaves the guide open; Add photos later makes the layout empty', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo);
  await toPhotosStep(page, 'Blank');
  await choosing(page, () => page.locator('[data-next]').click());
  await page.evaluate(() => document.querySelector('input[type="file"]').dispatchEvent(new Event('cancel')));
  await expect(page.locator('#toast')).toBeHidden();
  await expect(page.locator('.sheet-guide .page-title')).toHaveText('Photos');
  await page.locator('[data-later]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.strip-frames .fr.is-empty')).toHaveCount(1);
  await expect(page.locator('.tray-item')).toHaveCount(0);
  expect(problems).toEqual([]);
  await close();
});

test('Layouts: + Photos says it is waiting, then that they are added, tray or box', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo);
  await toPhotosStep(page, 'Blank');
  await page.locator('[data-later]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  const files = await pictures(page, 4);
  const chooser = await choosing(page, () => page.locator('[data-act="add-photos"]').click());
  await expect(page.locator('#toast')).toContainText('Waiting for your photos');
  // Its button can be seen (it was drawn in the toast's own colour).
  const [ink, ground] = await page.evaluate(() => [getComputedStyle(document.querySelector('.toast-action')).color, getComputedStyle(document.querySelector('.toast')).backgroundColor]);
  expect(ink).not.toBe(ground);
  await chooser.setFiles(files);
  await expect(page.locator('.sheet-small h2')).toHaveText('More photos than boxes');
  await expect(page.locator('#toast')).toBeHidden();
  await page.waitForTimeout(500);
  await page.locator('.sheet-small .choice[data-key="tray"]').click();
  await expect(page.locator('#toast')).toHaveText('4 photos added to the tray.');
  // One that isn't a picture is said too, never passed over quietly.
  const again = await choosing(page, () => page.locator('[data-act="add-photos"]').click());
  await again.setFiles([files[0], { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }]);
  await expect(page.locator('#toast')).toHaveText('One photo added. One file could not be opened. JPEG, PNG and MP4 work everywhere.');
  expect(problems).toEqual([]);
  await close();
});

test('Layouts: leaving while photos come in keeps every one of them', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo);
  await toPhotosStep(page, 'Blank');
  await page.locator('[data-later]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  const url = page.url();
  const chooser = await choosing(page, () => page.locator('[data-act="add-photos"]').click());
  // Left as the first of them lands, so the rest come in after the editor is shut.
  await page.evaluate(() => {
    new MutationObserver((_, o) => { if (document.querySelector('.tray-item')) { o.disconnect(); location.hash = '#/contents'; } })
      .observe(document.body, { childList: true, subtree: true });
  });
  await chooser.setFiles(await pictures(page, 8));
  await expect(page).toHaveURL(/#\/contents/);
  await expect(page.locator('#toast')).toHaveText('8 photos added to the tray.');
  await page.goto(url);
  await expect(page.locator('.tray-item')).toHaveCount(8);
  expect(problems).toEqual([]);
  await close();
});

test('Layouts: a new layout can be given a title, and Back keeps what was typed', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo);
  await toTitleStep(page, 'Blank');
  const title = page.locator('[data-title]');
  await title.fill('  Rooftop "golden" hour ');
  await page.locator('[data-next]').click();
  await expect(page.locator('.sheet-guide .page-title')).toHaveText('Photos');
  await page.locator('.page-foot [data-back]').click();
  await expect(title).toHaveValue('  Rooftop "golden" hour ');
  await title.press('Enter');
  await expect(page.locator('.sheet-guide .page-title')).toHaveText('Photos');
  await page.locator('[data-later]').click();
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.ed-name-btn span')).toHaveText('Rooftop "golden" hour');
  expect(problems).toEqual([]);
  await close();
});

test('Layouts: a skipped title names the layout for the day, whatever was typed before', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo);
  await toTitleStep(page, 'Blank');
  await page.locator('[data-title]').fill('Not this');
  await page.locator('[data-skip-title]').click();
  await page.locator('.page-foot [data-back]').click();
  await expect(page.locator('[data-title]')).toHaveValue('');
  await page.locator('[data-next]').click();
  await page.locator('[data-later]').click();
  await expect(page.locator('.ed-name-btn span')).toHaveText(/^Layout, \d{1,2} [A-Z][a-z]{2}$/);
  expect(problems).toEqual([]);
  await close();
});
