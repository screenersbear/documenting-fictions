// Ref, 23 Dec (Starky): on a computer, a board's Export saves to the computer,
// with Share beside it; on a phone it's still the one button for the share sheet.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { freshPage } from './_helpers.mjs';
import { widePage } from './_wide.mjs';

const settle = (page) => page.waitForTimeout(500); // sheets ignore taps for their first 450ms
// A browser that can share files, and what it was asked to share.
const canShare = () => { navigator.canShare = () => true; navigator.share = async (d) => { window.shared = d.files.map((f) => f.name); }; };

async function openBoard(page) {
  await page.evaluate(() => new Promise((ok) => {
    const now = new Date().toISOString();
    const words = (title) => ({ template: 'lp-grid-4', images: [], title, text: 'Words' });
    const req = indexedDB.open('ref-notebook');
    req.onsuccess = () => {
      const t = req.result.transaction('boards', 'readwrite');
      t.objectStore('boards').put({ id: 'b1', name: 'Night Diner', shape: 'letter-portrait', style: 'four', createdAt: now, updatedAt: now, pages: [words('One'), words('Two')] });
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }));
  await page.goto('/ref/#/board/b1');
  await expect(page.locator('.editor .page')).toBeVisible();
}
// Export, then Images or PDF: the sheet that hands them over.
async function exportAs(page, kind) {
  await page.locator('[data-t="export"]').click();
  await settle(page);
  await page.locator('.sheet .choice', { has: page.locator('.choice-label', { hasText: kind }) }).click();
  const ready = page.locator('.sheet', { has: page.locator('h2', { hasText: /^Your .* ready$/ }) });
  await expect(ready).toBeVisible({ timeout: 15000 });
  await settle(page);
  return ready;
}

test('on a computer, a board saves to the computer, or is shared', async ({ browser }, testInfo) => {
  const { page, problems, close } = await widePage(browser, testInfo, '/ref/#/boards', [canShare]);
  await openBoard(page);
  let ready = await exportAs(page, 'PDF');
  await expect(ready.locator('[data-send]')).toHaveText(['Share', 'Save to computer']);
  let download = page.waitForEvent('download');
  await ready.locator('[data-send="save"]').click();
  let file = await download;
  expect(file.suggestedFilename()).toBe('night-diner.pdf');
  expect(readFileSync(await file.path()).toString('latin1').startsWith('%PDF-')).toBe(true);
  await expect(ready).toHaveCount(0);

  ready = await exportAs(page, 'Images');
  await expect(ready.locator('.sheet-message')).toContainText('Saved together as one ZIP.');
  download = page.waitForEvent('download');
  await ready.locator('[data-send="save"]').click();
  file = await download;
  expect(file.suggestedFilename()).toBe('night-diner.zip');
  expect(readFileSync(await file.path()).toString('latin1')).toContain('night-diner-02.jpg');
  expect(await page.evaluate(() => window.shared)).toBeUndefined();

  ready = await exportAs(page, 'PDF');
  await ready.locator('[data-send="share"]').click();
  await expect.poll(() => page.evaluate(() => window.shared)).toEqual(['night-diner.pdf']);
  expect(problems).toEqual([]);
  await close();
});

test('on a phone, the one button opens the share sheet', async ({ browser }, testInfo) => {
  test.skip(!testInfo.project.use.isMobile, 'a finger, not a mouse');
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true });
  await page.evaluate(canShare);
  await openBoard(page);
  const ready = await exportAs(page, 'Images');
  await expect(ready.locator('[data-send]')).toHaveText(['Save all 2 or share']);
  await ready.locator('[data-send]').click();
  await expect.poll(() => page.evaluate(() => window.shared)).toEqual(['night-diner-01.jpg', 'night-diner-02.jpg']);
  expect(problems).toEqual([]);
  await ctx.close();
});

// 24 Dec: a photo still on its way from the other device was drawn as a blank
// place, with no word.
test('a board with a photo still coming asks before it is exported', async ({ browser }, testInfo) => {
  const { page, problems, close } = await widePage(browser, testInfo, '/ref/#/boards', [canShare]);
  await openBoard(page);
  await page.evaluate(() => new Promise((ok) => {
    const req = indexedDB.open('ref-notebook');
    req.onsuccess = () => {
      const t = req.result.transaction('boards', 'readwrite');
      const s = t.objectStore('boards');
      s.get('b1').onsuccess = (e) => { const b = e.target.result; b.pages[0].images = [{ id: 'on-its-way' }]; s.put(b); };
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }));
  await page.reload();
  problems.length = 0; // reloading cuts off icons still on their way
  await expect(page.locator('.editor .page')).toBeVisible();
  const pick = async () => {
    await page.locator('[data-t="export"]').click();
    await settle(page);
    await page.locator('.sheet .choice', { has: page.locator('.choice-label', { hasText: 'PDF' }) }).click();
    const ask = page.locator('.sheet', { hasText: 'Some photos are still coming' });
    await expect(ask).toContainText('One photo is still on its way from your other device.');
    await settle(page);
    return ask;
  };
  await (await pick()).locator('[data-no]').click();
  await settle(page);
  await expect(page.locator('.sheet')).toHaveCount(0);
  await (await pick()).locator('[data-yes]').click();
  await expect(page.locator('.sheet h2', { hasText: /^Your PDF is ready$/ })).toBeVisible({ timeout: 15000 });
  expect(problems).toEqual([]);
  await close();
});
