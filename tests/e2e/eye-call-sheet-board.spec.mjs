// The Eye's Share as PDF (the call sheet), 7 Dec (Starky). SHARE CALL SHEET
// at the foot of a shoot's page, under the details (Reflection last), opens
// the same share as the ••• menu's Share as PDF. With Mood board
// ticked, the PDF carries the whole mood board, the boards from Ref first
// (each page a picture), then the board's own photos. It used to leave the
// Ref boards out, so a board made in Ref never reached the PDF.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function seed(day) {
  if (sessionStorage.getItem('eye-sheet-seeded')) return;
  sessionStorage.setItem('eye-sheet-seeded', '1');
  localStorage.setItem('ref-notebook-tags', 'off');
  const shoots = [{ id: 's1', title: 'Spring lookbook', category: 'portfolio_building', status: 'waiting_to_shoot', date: day, startTime: '00:00', endTime: '23:59',
    location: { name: 'Studio', address: '' }, references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no',
    talents: [{ id: 't1', name: 'June Park', socialHandles: [] }], teamMembers: [],
    shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false }];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
// Counts the pictures jsPDF puts in, once it's loaded (its file fills
// window.jspdf in after making it, so the count goes on at first use).
function countPictures() {
  window.__pictures = 0;
  let lib;
  Object.defineProperty(window, 'jspdf', {
    configurable: true,
    set: (v) => { lib = v; },
    get: () => {
      const api = lib && lib.jsPDF && lib.jsPDF.API;
      if (api && !api.__counted) {
        const add = api.addImage;
        api.addImage = function (...args) { window.__pictures++; return add.apply(this, args); };
        api.__counted = true;
      }
      return lib;
    },
  });
}
// A board from Ref sent to the shoot with two pages, and one photo of the shoot's own.
async function boardOnShoot(page, withRef) {
  await page.evaluate(async (ref) => {
    const jpeg = (colour, w, h) => new Promise((ok) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, w, h);
      c.toBlob((b) => ok(b), 'image/jpeg', 0.8);
    });
    if (ref) {
      const pic = async (colour) => ({ type: 'image/jpeg', bytes: await (await jpeg(colour, 300, 400)).arrayBuffer() });
      const pages = [await pic('#C9A27E'), await pic('#4F6D7A')];
      await window.DFData.saveLink({ type: 'moodboard', fromApp: 'ref', fromId: 'b1', toApp: 'the-eye', toId: 's1', name: 'Spring looks', pageCount: 2, frozenAt: '2026-12-01T10:00:00.000Z' }, { cover: pages[0], pages });
    }
    const own = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); jpeg('#7FA79A', 300, 400).then((b) => r.readAsDataURL(b)); });
    await new Promise((ok) => {
      const req = indexedDB.open('starky-moodboards', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('images');
      req.onsuccess = () => { const tx = req.result.transaction('images', 'readwrite'); tx.objectStore('images').put([{ src: own, caption: '' }], 's1'); tx.oncomplete = () => { req.result.close(); ok(); }; };
    });
  }, withRef);
}
async function buildCallSheet(page, moodboard) {
  await page.locator('#shootBandMore').click();
  await page.locator('#shootMoreShareBtn').click();
  await expect(page.locator('#pdfSectionsOverlay')).toBeVisible();
  await page.locator('#pdfSectionMoodboard').setChecked(moodboard);
  await page.locator('#pdfSectionsBuildBtn').click();
  await expect(page.locator('#pdfPreviewOverlay')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('#pdfPreviewPages canvas, #pdfPreviewPages img').first()).toBeVisible({ timeout: 20000 });
  await page.locator('#pdfPreviewCloseBtn').click();
  await expect(page.locator('#pdfPreviewOverlay')).toBeHidden();
}

test("Share as PDF with Mood board ticked puts in the Ref board's pages and the board's own photos", async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed, today());
  await ctx.addInitScript(countPictures);
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await boardOnShoot(page, true);
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootFront')).toBeVisible();
  // The logo, Ref's two pages, then the board's own photo.
  await buildCallSheet(page, true);
  expect(await page.evaluate(() => window.__pictures)).toBe(4);
  // Unticked: only the logo.
  await page.evaluate(() => { window.__pictures = 0; });
  await buildCallSheet(page, false);
  expect(await page.evaluate(() => window.__pictures)).toBe(1);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Share as PDF with no board from Ref still puts in the photos on the mood board', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed, today());
  await ctx.addInitScript(countPictures);
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await boardOnShoot(page, false);
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await buildCallSheet(page, true);
  expect(await page.evaluate(() => window.__pictures)).toBe(2);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('SHARE CALL SHEET under the details opens the same share as the ••• menu', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed, today());
  await page.goto('/the-eye/?shoot=s1');
  await expect(page.locator('#shootFront')).toBeVisible();
  const btn = page.locator('#shootFrontShareBtn');
  await expect(btn).toHaveText(/share call sheet/i);
  // Under the details, not fixed: it scrolls with the page.
  const below = await page.evaluate(() => {
    const b = document.getElementById('shootFrontShareBtn');
    const rows = document.getElementById('shootDetailRows');
    return { after: b.getBoundingClientRect().top >= rows.getBoundingClientRect().bottom, position: getComputedStyle(b).position };
  });
  expect(below).toEqual({ after: true, position: 'static' });
  // Berry blade black, not the next step's mango.
  expect(await btn.evaluate((b) => getComputedStyle(b).backgroundColor)).toBe('rgb(49, 61, 69)');
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await expect(page.locator('#pdfSectionsOverlay')).toBeVisible();
  await expect(page.locator('#pdfSectionMoodboard')).toBeChecked();
  expect(problems).toEqual([]);
  await ctx.close();
});
