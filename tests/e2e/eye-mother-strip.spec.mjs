// Mother's strip on a shoot's page (Mother's Build 87): only in the Mac app, once the Mac hands over her
// cards file. The test stands in for the Mac app (window.webkit.messageHandlers.dfAssist) the way
// mac/assist.swift answers: { get } gets her file back through DFMotherFile, { not } is kept.
import { mkdirSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const SHOTS = 'reports/eye-mother-strip';
const LESSON = { id: 'a1', page: 'shoot', kind: 'lesson', label: 'From a past shoot', text: 'A gridded light from the side kept skin from going green.',
  from: 'Your reflection on Night diner, Oct 4', into: 'shootingNotes' };
const PROMPT = { id: 'b2', page: 'shoot', kind: 'prompt', label: 'A prompt that worked', text: 'You just found something in the dryer that isn’t yours.',
  from: 'Directions for talent, Night diner, Oct 4', into: 'talentDirections' };

function seed() {
  if (sessionStorage.getItem('eye-mother-seeded')) return;
  sessionStorage.setItem('eye-mother-seeded', '1');
  const base = { references: [], frameworkTags: [], moodboardComplete: false, teamRequired: 'no', talents: [], teamMembers: [], shotList: [], lightingSetups: [], archived: false };
  const shoots = [
    { ...base, id: 'p1', title: 'Laundromat at closing time', category: 'portrait', status: 'planning', date: '2026-12-13', location: { name: 'A corner laundromat', address: '' }, shootingNotes: 'Bring the haze.' },
    { ...base, id: 'p2', title: 'Orchids', category: 'portrait', status: 'planning', date: '2026-12-20', location: { name: 'Home', address: '' } },
  ];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
// The Mac app, as mac/assist.swift answers. window.__motherFile is her file (null: no strip).
function macApp(file) {
  window.__asked = [];
  window.__motherFile = file;
  window.webkit = { messageHandlers: { dfAssist: { postMessage: (m) => {
    window.__asked.push(m);
    if (m && m.get) setTimeout(() => window.DFMotherFile && window.DFMotherFile(window.__motherFile), 0);
  } } } };
}
const notes = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.find((s) => s.id === 'p1') || {}).shootingNotes);

test('the strip, the dot, her panel; Use adds and Undo takes it out; Not this hides a card', async ({ browser }, testInfo) => {
  test.skip(testInfo.project.name === 'iphone', 'the Mac app only');
  mkdirSync(SHOTS, { recursive: true });
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await ctx.addInitScript(macApp, { v: 1, at: '2026-12-07T12:00:00Z', shoots: { p1: [LESSON, PROMPT] } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  const strip = page.locator('#eyeMotherStrip');
  await expect(strip).toBeVisible();
  await expect(strip.locator('.eye-mother-count')).toHaveText('2 for this shoot');
  await expect(strip.locator('.eye-mother-dot')).toBeVisible();
  // The page keeps its width less the strip; nothing opened on its own.
  await expect(page.locator('.eye-mother-panel')).toBeHidden();
  const box = await page.locator('#eyeMother').boundingBox();
  expect(Math.round(box.width)).toBe(64);
  await page.screenshot({ path: `${SHOTS}/1-strip.png` });

  await strip.click();
  const panel = page.locator('.eye-mother-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('.eye-mother-for')).toHaveText('For Laundromat at closing time');
  await expect(panel.locator('.eye-mother-card')).toHaveCount(2);
  await expect(panel.locator('.eye-mother-card').first().locator('.df-slip-line')).toHaveText(LESSON.from);
  await page.waitForTimeout(400); // the page and its foot bar slide over
  await page.screenshot({ path: `${SHOTS}/2-panel.png` });

  await panel.locator('[data-mother-use="a1"]').click();
  await expect(panel.locator('[data-mother-card="a1"] .eye-mother-added')).toHaveText('✓ Added');
  await expect.poll(() => notes(page), { timeout: 5000 }).toBe(`Bring the haze.\n${LESSON.text}`);
  await panel.locator('[data-mother-undo="a1"]').click();
  await expect(panel.locator('[data-mother-use="a1"]')).toBeVisible();
  await expect.poll(() => notes(page), { timeout: 5000 }).toBe('Bring the haze.');

  await panel.locator('[data-mother-not="b2"]').click();
  await expect(panel.locator('.eye-mother-card')).toHaveCount(1);
  expect(await page.evaluate(() => window.__asked.filter((m) => m.not))).toEqual([{ not: { shoot: 'p1', card: 'b2' } }]);
  await page.locator('.eye-mother-close').click();
  await expect(panel).toBeHidden();
  await expect(strip.locator('.eye-mother-count')).toHaveText('1 for this shoot');

  // Another shoot with nothing: the strip without the dot.
  await page.goto('/the-eye/?shoot=p2');
  await expect(page.locator('#eyeMotherStrip')).toBeVisible();
  await expect(page.locator('#eyeMotherStrip .eye-mother-dot')).toBeHidden();
  await expect(page.locator('#eyeMotherStrip .eye-mother-count')).toHaveText('');
  expect(problems).toEqual([]);
  await ctx.close();
});

test('no strip without the Mac app, or with Mother not on this Mac', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/the-eye/', { returning: true });
  await ctx.addInitScript(seed);
  await page.goto('/the-eye/?shoot=p1');
  await expect(page.locator('#shootFront')).toBeVisible();
  await expect(page.locator('#eyeMother')).toBeHidden();
  await page.close();
  const other = await ctx.newPage();
  await other.addInitScript(macApp, null);
  await other.goto('/the-eye/?shoot=p1');
  await expect(other.locator('#shootFront')).toBeVisible();
  await expect.poll(() => other.evaluate(() => window.__asked.length)).toBeGreaterThan(0);
  await expect(other.locator('#eyeMother')).toBeHidden();
  expect(problems).toEqual([]);
  await ctx.close();
});
