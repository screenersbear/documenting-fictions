// On a big monitor (Starky, 22 Dec: "I think it needs more work", a shoot's
// page at 2,560px with most of the window empty; DESIGN.md 9.11): the band
// runs edge to edge, a shoot's page is three columns, small groups share a
// line, and Today's cards and Promises stand side by side. Every pane is
// still the phone's screen, part for part.
import { test, expect } from '@playwright/test';
import { PHONE, WIDE, widePage, parts, box, eyeSection } from './_wide.mjs';
import { eyeShoot, weekdayDate } from './_rounds.mjs';

const BIG = { width: 2560, height: 1374 };
const lefts = (page, sel) => page.locator(sel).evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));

function eyeSeed() {
  if (sessionStorage.getItem('big-eye-seeded')) return;
  sessionStorage.setItem('big-eye-seeded', '1');
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const shoot = (o) => ({ category: 'headshot', startTime: '', endTime: '', location: { name: '', address: '' }, references: [], frameworkTags: [],
    talents: [], shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, ...o });
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots: [
    shoot({ id: 'b1', title: 'Firehouse headshots', status: 'captured', date: day(-12) }),
    shoot({ id: 'b2', title: 'Mara Lindqvist', status: 'planning', date: day(20) }),
    shoot({ id: 'b3', title: 'Winter story', status: 'planning', date: day(30) }),
    shoot({ id: 'b4', title: 'Noor Haddad', status: 'delivered', date: day(-40), premise: 'The artist in her own colours.', lessonsLearned: 'Talk first.' }),
  ], projects: [], journalEntries: [] }));
}
async function open(browser, testInfo, path, seeds) {
  const w = await widePage(browser, testInfo, path, seeds);
  await w.page.setViewportSize(BIG);
  await w.page.reload();
  await w.page.waitForLoadState('networkidle').catch(() => {});
  return w;
}
// The page's three columns: one place each for their left edges, their tops level.
async function threeColumns(page) {
  await expect(page.locator('#shootFront')).toHaveClass(/in-three/);
  const status = await box(page, '#shootStatusTag');
  const two = await box(page, '#shootFront .col-two');
  const three = await box(page, '#shootFront .col-three');
  expect(two.x).toBeGreaterThan(status.right);
  expect(three.x).toBeGreaterThan(two.right);
  expect(Math.abs(two.y - status.y)).toBeLessThan(3);
  expect(Math.abs(three.y - status.y)).toBeLessThan(3);
  await expect(page.locator('#shootFront .col-three')).toHaveText(/The details/i);
  expect((await box(page, '#shootNextBtn')).x, 'the foot button stands under The details').toBe(three.x);
  return { status, two, three };
}

test('The Eye: a shoot from the Overview fills the window, its band edge to edge, in three columns', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo, '/the-eye/', [eyeSeed]);
  await eyeSection(page, 'overview');
  await page.locator('#view-overview .shoot-row', { hasText: 'Firehouse headshots' }).first().click();
  await expect(page.locator('#shootFrontTitle')).toHaveText('Firehouse headshots');
  const band = await box(page, '#shootModalOverlay .shoot-band');
  expect([band.x, band.right]).toEqual([0, BIG.width]);
  const { status, three } = await threeColumns(page);
  expect(status.x).toBe(48);
  expect(three.right).toBe(BIG.width - 48);
  const wideParts = await parts(page, '#shootModalOverlay');

  // A part of the page: its band runs edge to edge too, on a big window and on a middling one.
  await page.locator('#shootDetailRows .detail-row[data-page="logisticsHeading"]').first().click();
  await expect(page.locator('#shootFront')).toBeHidden();
  for (const size of [BIG, WIDE, { width: 1000, height: 800 }]) {
    await page.setViewportSize(size);
    const b = await box(page, '#shootModalOverlay .shoot-band');
    expect([b.x, b.right], `${size.width} wide`).toEqual([0, size.width]);
  }
  await page.click('#shootBandBack');

  // Two columns at 1440, the phone's page at a phone's size, three again.
  await page.setViewportSize(WIDE);
  await expect(page.locator('#shootFront')).not.toHaveClass(/in-three/);
  const at = await box(page, '#shootFront .col-two');
  expect(Math.abs(at.y - (await box(page, '#shootStatusTag')).y)).toBeLessThan(3);
  await page.setViewportSize(PHONE);
  expect(await parts(page, '#shootModalOverlay'), 'the phone\'s parts, in order').toEqual(wideParts);
  await page.setViewportSize(BIG);
  await threeColumns(page);
  expect(problems).toEqual([]);
  await close();
});

test('The Eye: Shoots\' small groups share a line, a shoot opens beside them in three columns, and Stats has its charts', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo, '/the-eye/', [eyeSeed]);
  await eyeSection(page, 'shoots');
  const tops = await page.locator('#shootList .shoot-status-group').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(tops.length).toBe(3);
  expect(new Set(tops).size, 'three small groups, one line').toBe(1);
  await page.locator('#shootList .shoot-row', { hasText: 'Noor Haddad' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-beside', 'shoots');
  await threeColumns(page);
  expect(new Set(await lefts(page, '#shootList .shoot-row:not(.is-open)')).size, 'the list is one column').toBe(1);
  await page.keyboard.press('Escape');
  // Stats came up with no charts: it asked for a part of the app that was gone.
  await eyeSection(page, 'stats');
  await expect(page.locator('#statsCarousel')).toContainText(/Categories/i);
  expect(problems).toEqual([]);
  await close();
});

test('Rounds: Today\'s cards side by side, one at a time again in a smaller window', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo, '/rounds/', [weekdayDate, eyeShoot]);
  const cards = page.locator('#view .stack-item');
  await expect(cards).toHaveCount(2);
  const [one, two] = [await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()];
  expect(two.x).toBeGreaterThan(one.x + one.width);
  expect(Math.round(two.y)).toBe(Math.round(one.y));
  // LATER on the second leaves the first.
  const name = (await cards.nth(0).locator('.card-name').textContent()).trim();
  await cards.nth(1).locator('[data-later]').click();
  await expect(cards).toHaveCount(1);
  await expect(cards.locator('.card-name')).toHaveText(name);
  await page.setViewportSize(WIDE);
  await expect(page.locator('#view .stack .card.top')).toHaveCount(1);
  await expect(cards).toHaveCount(0);
  await page.setViewportSize(BIG);
  await expect(cards).toHaveCount(1);
  expect(problems).toEqual([]);
  await close();
});

test('Rounds: what you promised beside what they promised', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo, '/rounds/', [weekdayDate, eyeShoot]);
  await expect(page.locator('#view .stack-item')).toHaveCount(2);
  await page.evaluate(() => new Promise((ok) => {
    const req = indexedDB.open('rounds');
    req.onsuccess = () => {
      const t = req.result.transaction('people', 'readwrite');
      const s = t.objectStore('people');
      s.getAll().onsuccess = (e) => e.target.result.forEach((p, i) => s.put({ ...p, promises: [{ id: `q${i}`, mine: i === 0, what: 'Send the selects', due: '', made: '', open: true }] }));
      t.oncomplete = () => { req.result.close(); ok(); };
    };
  }));
  await page.click('#navbar .sec-promises');
  const parted = page.locator('#view .prom-part');
  await expect(parted).toHaveCount(2);
  const [mine, theirs] = [await parted.nth(0).boundingBox(), await parted.nth(1).boundingBox()];
  expect(theirs.x).toBeGreaterThan(mine.x + mine.width);
  expect(Math.round(theirs.y)).toBe(Math.round(mine.y));
  await page.setViewportSize(WIDE);
  await expect.poll(async () => (await parted.nth(1).boundingBox()).y).toBeGreaterThan(mine.y + 10);
  expect(problems).toEqual([]);
  await close();
});

test('Ref: a part\'s tags stand side by side, and still fold shut', async ({ browser }, testInfo) => {
  const { page, problems, close } = await open(browser, testInfo, '/ref/#/folders', [() => localStorage.setItem('ref-notebook-tags', 'off')]);
  await expect(page.locator('.tag-row.special')).toHaveCount(3);
  expect(new Set(await lefts(page, '.tag-row.special')).size).toBe(3);
  await page.locator('[data-fold="photos"]').click();
  await expect(page.locator('.tag-row.special').first()).toBeHidden();
  expect(problems).toEqual([]);
  await close();
});
