// On a wide window, side by side and in columns (Starky, 18 Dec; DESIGN.md
// 9.11): a list and the page it opens sit side by side, a long page is laid
// out in columns, and a board or a layout has its tray at the left. His
// condition: every pane is still one whole phone screen (same parts, words,
// buttons, order), the app is always at exactly one phone screen, and a
// narrow window shows that screen with its Back working. Each test checks
// the layout at 1440 x 900, then narrows the same page to a phone's size.
import { test, expect } from '@playwright/test';
import { WIDE, PHONE, widePage, parts, box, wordsBox, eyeSection as toSection } from './_wide.mjs';
import { eyeShoot, weekdayDate } from './_rounds.mjs';

const settle = (page, ms = 500) => page.waitForTimeout(ms); // sheets ignore taps for their first 450ms
// What the phone's screen has that a pane with its list beside it doesn't: Back, and the place Back names.
const withoutBack = (list, place) => list.filter((p) => !/^\[(button|a)\] Back$/.test(p) && p !== place);

// ---------- The Eye ----------
// Two shoots being planned, one ready, one delivered with its reflection, and one in the Archive.
function eyeSeed() {
  if (sessionStorage.getItem('wide-eye-seeded')) return;
  sessionStorage.setItem('wide-eye-seeded', '1');
  const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const shoot = (o) => ({ title: '', category: 'headshot', startTime: '10:00', endTime: '12:00', location: { name: 'The studio', address: '' },
    references: [], frameworkTags: [], moodboardComplete: true, teamRequired: 'no', talents: [],
    shotList: [], lightingSetups: [], shootingNotes: '', lessonsLearned: '', archived: false, ...o });
  const shoots = [
    shoot({ id: 'w1', title: 'Winter story', status: 'planning', date: day(20) }),
    shoot({ id: 'w5', title: 'Harbour light', status: 'planning', date: day(30) }),
    shoot({ id: 'w2', title: 'Mara Lindqvist', status: 'waiting_to_shoot', date: day(4), shotList: [{ id: 'a', text: 'By the window', starred: true }] }),
    shoot({ id: 'w3', title: 'Noor Haddad', status: 'delivered', date: day(-12), premise: 'The artist in her own colours.',
      whatWentRight: 'She relaxed once we talked.', couldBeBetter: 'Ran out of time.', lessonsLearned: 'Talk first.' }),
    shoot({ id: 'w4', title: 'Old harbour', status: 'delivered', date: day(-200), archived: true, lessonsLearned: 'Bring a second light.' }),
  ];
  localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
}
async function openEye(browser, testInfo) {
  const w = await widePage(browser, testInfo, '/the-eye/', [eyeSeed]);
  await w.page.reload();
  await w.page.waitForLoadState('networkidle').catch(() => {});
  return w;
}
const overlayHidden = (page) => page.evaluate(() => document.getElementById('shootModalOverlay').hidden);

test.describe('The Eye on a wide window', () => {
  test('a shoot opens beside the Shoots list, in two columns, and is the phone\'s page when the window is narrow', async ({ browser }, testInfo) => {
    const { page, problems, close } = await openEye(browser, testInfo);
    await toSection(page, 'shoots');
    // The Overview is put away: Shoots' band is at the top of the window (it used to show above every section).
    await expect(page.locator('#view-overview')).toBeHidden();
    expect((await box(page, '#view-shoots > .band')).y).toBe(0);
    // With no shoot open, Shoots is tiles across the window, as before.
    const tiles = await page.locator('#shootList .shoot-row').evaluateAll((rows) => rows.map((r) => Math.round(r.getBoundingClientRect().left)));
    expect(new Set(tiles).size, 'tiles side by side').toBeGreaterThan(1);
    const listAlone = await parts(page, '#view-shoots');

    await page.locator('#shootList .shoot-row', { hasText: 'Noor Haddad' }).click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Noor Haddad');
    await expect(page.locator('html')).toHaveAttribute('data-beside', 'shoots');
    // The list: a 400px column at the rail's right, one row under another, the open one marked.
    const list = await box(page, '#view-shoots');
    expect([list.x, list.w]).toEqual([104, 400]);
    const rows = await page.locator('#shootList .shoot-row:not(.is-open)').evaluateAll((els) => els.map((r) => Math.round(r.getBoundingClientRect().left)));
    expect(rows.length).toBe(3);
    expect(new Set(rows).size, 'one column of rows').toBe(1);
    await expect(page.locator('#shootList .shoot-row.is-open')).toHaveCount(1);
    await expect(page.locator('#shootList .shoot-row.is-open .shoot-row-title')).toHaveText('Noor Haddad');
    // The section's band runs the width of the window, above both.
    const band = await box(page, '#view-shoots > .band');
    expect([band.x, band.right]).toEqual([104, WIDE.width]);
    // Scrolled, the list's rows go up under the band, never over it.
    await page.locator('#view-shoots').evaluate((el) => { el.scrollTop = 120; });
    const over = await page.evaluate(() => { const el = document.elementFromPoint(300, 60); return !!el.closest('.band'); });
    expect(over, 'the band stays on top of the scrolled list').toBe(true);
    await page.locator('#view-shoots').evaluate((el) => { el.scrollTop = 0; });
    // The page: beside the list, under the band; no Back, More at its top right.
    const pane = await box(page, '#shootModalOverlay');
    expect(pane.x).toBe(504);
    expect(pane.y).toBeGreaterThanOrEqual(band.bottom);
    expect(pane.right).toBe(WIDE.width);
    await expect(page.locator('#shootBandBack')).toBeHidden();
    await expect(page.locator('#shootBandMore')).toBeVisible();
    expect((await box(page, '#shootBandMore')).x).toBeGreaterThan(WIDE.width - 120);
    // Two columns: where it stands at the left; the final images, the idea and the details at the right, side by side.
    const status = await box(page, '#shootStatusTag');
    const finals = await box(page, '#shootFrontCards .col-two');
    await expect(page.locator('#shootFrontCards .col-two')).toContainText('Final images');
    expect(finals.x).toBeGreaterThan(status.right);
    expect(Math.abs(finals.y - status.y)).toBeLessThan(3);
    const details = await box(page, '#shootDetailRows');
    expect(details.x).toBe(finals.x);
    expect((await box(page, '#shootFrontCards .front-title-row >> nth=0')).x, 'the reflection stays in the left column').toBe(status.x);
    // The foot bar: fixed at the pane's foot, one column wide, at the right.
    const foot = await box(page, '#shootNextBtn');
    expect(foot.x).toBe(finals.x);
    expect(foot.bottom).toBeLessThanOrEqual(WIDE.height);
    // The list beside it is the Shoots screen, whole: the same parts as with no shoot open.
    expect(await parts(page, '#view-shoots')).toEqual(listAlone);
    const paneParts = await parts(page, '#shootModalOverlay');

    // Narrow (the compact button): the phone's screen is that shoot's page, and nothing else.
    await page.setViewportSize(PHONE);
    const phonePane = await box(page, '#shootModalOverlay');
    expect([phonePane.x, phonePane.y, phonePane.w]).toEqual([0, 0, PHONE.width]);
    await expect(page.locator('#shootBandBack')).toBeVisible();
    await expect(page.locator('#shootBandPlace')).toHaveText('Shoots');
    // The same parts, words and buttons, in the same order; only Back (and the place it names) differs.
    expect(withoutBack(await parts(page, '#shootModalOverlay'), 'Shoots')).toEqual(paneParts);
    // Wide again: side by side again, nothing lost.
    await page.setViewportSize(WIDE);
    await expect(page.locator('#shootBandBack')).toBeHidden();
    expect((await box(page, '#shootModalOverlay')).x).toBe(504);
    await expect(page.locator('#shootFrontTitle')).toHaveText('Noor Haddad');
    // Narrow once more: Back goes to the Shoots list, as on the phone.
    await page.setViewportSize(PHONE);
    await page.click('#shootBandBack');
    expect(await overlayHidden(page)).toBe(true);
    await expect(page.locator('#view-shoots')).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-beside', /./);
    expect(problems).toEqual([]);
    await close();
  });

  test('Escape, another row, the rail: each leaves the open shoot the way Back does', async ({ browser }, testInfo) => {
    const { page, problems, close } = await openEye(browser, testInfo);
    await toSection(page, 'shoots');
    await page.locator('#shootList .shoot-row', { hasText: 'Mara Lindqvist' }).click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Mara Lindqvist');
    // A part of the page opens in the pane, with Back to the front page.
    await page.locator('#shootDetailRows .detail-row[data-page="logisticsHeading"]').first().click();
    await expect(page.locator('#shootFront')).toBeHidden();
    await expect(page.locator('#shootBandBack')).toBeVisible();
    await expect(page.locator('#shootBandPlace')).toHaveText('Mara Lindqvist');
    // Something typed there is kept when another shoot is picked from the list.
    await page.fill('#shootStartTime', '09:30');
    await page.keyboard.press('Escape');
    await expect(page.locator('#shootFront')).toBeVisible();
    expect(await overlayHidden(page)).toBe(false);
    await page.locator('#shootList .shoot-row', { hasText: 'Winter story' }).click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Winter story');
    await expect(page.locator('#shootList .shoot-row.is-open .shoot-row-title')).toHaveText('Winter story');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1')).shoots.find((s) => s.id === 'w2').startTime);
    expect(saved).toBe('09:30');
    // Typed a digit at a time, half past stays, and a shoot keeps its length
    // when it moves (24 Dec: 9:30 to 5 became 10 to 12).
    await page.locator('#shootDetailRows .detail-row[data-page="logisticsHeading"]').first().click();
    const start = page.locator('#shootStartTime');
    const end = page.locator('#shootEndTime');
    // What the page hears after each digit, the same in every browser (an iPhone's wheel takes no keys).
    const type = async (input, ...values) => { for (const value of values) await input.fill(value); };
    await type(start, '09:03', '09:30');
    await end.focus();
    await expect(start).toHaveValue('09:30');
    await expect(end).toHaveValue('11:30');
    await type(end, '05:00', '17:00');
    await start.focus();
    await expect(end).toHaveValue('17:00');
    await type(start, '10:01', '10:14');
    await end.focus();
    await expect(start).toHaveValue('10:00');
    await expect(end).toHaveValue('17:30');
    await page.keyboard.press('Escape');
    await expect(page.locator('#shootFront')).toBeVisible();
    // Being planned: the mood board starts the right column.
    await expect(page.locator('#shootFrontCards .col-two')).toContainText('Mood board');
    // A click on its own row changes nothing.
    await page.locator('#shootList .shoot-row.is-open .shoot-row-title').click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Winter story');
    // With a popup open (Options), Escape is the popup's: the shoot behind it stays.
    await page.locator('#view-shoots > .band .band-options').click();
    await expect(page.locator('#appMenuOverlay')).toBeVisible();
    await settle(page);
    await page.keyboard.press('Escape');
    expect(await overlayHidden(page)).toBe(false);
    await page.click('#appMenuCancelBtn');
    await expect(page.locator('#appMenuOverlay')).toBeHidden();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Winter story');
    // Escape on the front page: the list alone.
    await page.keyboard.press('Escape');
    expect(await overlayHidden(page)).toBe(true);
    await expect(page.locator('html')).not.toHaveAttribute('data-beside', /./);
    // The rail, with a shoot open: it shuts, and the section turns.
    await page.locator('#shootList .shoot-row', { hasText: 'Noor Haddad' }).click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Noor Haddad');
    // A new name shows in the list beside it once it's saved.
    await page.locator('#shootDetailRows .detail-row[data-page="basicInfoHeading"]').first().click();
    await page.fill('#shootTitle', 'Noor Haddad, day two');
    await page.keyboard.press('Escape');
    await expect(page.locator('#shootFront')).toBeVisible();
    await expect(page.locator('#shootList .shoot-row.is-open .shoot-row-title')).toHaveText('Noor Haddad, day two', { timeout: 8000 });
    await toSection(page, 'archive');
    expect(await overlayHidden(page)).toBe(true);
    expect(problems).toEqual([]);
    await close();
  });

  test('the Archive opens a shoot beside it the same way; from the Overview a shoot has the whole window, in two columns', async ({ browser }, testInfo) => {
    const { page, problems, close } = await openEye(browser, testInfo);
    await toSection(page, 'archive');
    await page.locator('#archiveList .archive-month').first().click(); // its month opens
    await page.locator('#archiveList .shoot-row', { hasText: 'Old harbour' }).click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Old harbour');
    await expect(page.locator('html')).toHaveAttribute('data-beside', 'archive');
    const list = await box(page, '#view-archive');
    expect([list.x, list.w]).toEqual([104, 400]);
    expect((await box(page, '#shootModalOverlay')).x).toBe(504);
    await expect(page.locator('#archiveList .shoot-row.is-open')).toHaveCount(1);
    await expect(page.locator('#shootBandBack')).toBeHidden();
    await page.keyboard.press('Escape');
    expect(await overlayHidden(page)).toBe(true);

    // The Overview isn't a list: its shoot's page has the whole window, with Back, as before.
    await toSection(page, 'overview');
    await page.locator('#view-overview .shoot-row', { hasText: 'Winter story' }).first().click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Winter story');
    await expect(page.locator('html')).not.toHaveAttribute('data-beside', /./);
    expect((await box(page, '#shootModalOverlay')).x).toBe(0);
    await expect(page.locator('#shootBandBack')).toBeVisible();
    const status = await box(page, '#shootStatusTag');
    const right = await box(page, '#shootFront .col-two');
    expect(right.x).toBeGreaterThan(status.right);
    expect(problems).toEqual([]);
    await close();
  });

  test('beside the list in a window too narrow for two columns, the page is one column', async ({ browser }, testInfo) => {
    const { page, problems, close } = await openEye(browser, testInfo);
    await page.setViewportSize({ width: 1200, height: 800 });
    await toSection(page, 'shoots');
    await page.locator('#shootList .shoot-row', { hasText: 'Noor Haddad' }).click();
    await expect(page.locator('#shootFrontTitle')).toHaveText('Noor Haddad');
    expect((await box(page, '#shootModalOverlay')).x).toBe(504);
    const status = await box(page, '#shootStatusTag');
    const finals = await box(page, '#shootFrontCards .col-two');
    expect(finals.x).toBe(status.x);
    expect(finals.y).toBeGreaterThan(status.bottom);
    const overflow = await page.evaluate(() => { const m = document.querySelector('#shootModalOverlay > .modal'); return m.scrollWidth - m.clientWidth; });
    expect(overflow, 'nothing spills off the side').toBeLessThanOrEqual(1);
    expect(problems).toEqual([]);
    await close();
  });
});

// ---------- Rounds ----------
async function openRoundsWide(browser, testInfo) {
  const w = await widePage(browser, testInfo, '/rounds/', [weekdayDate, eyeShoot]);
  await w.page.reload();
  await w.page.waitForLoadState('networkidle').catch(() => {});
  await expect(w.page.locator('#view .band')).toBeVisible();
  return w;
}
const hashOf = (page) => page.evaluate(() => location.hash);

test.describe('Rounds on a wide window', () => {
  test('a person opens beside People, and is the phone\'s page when the window is narrow', async ({ browser }, testInfo) => {
    const { page, problems, close } = await openRoundsWide(browser, testInfo);
    await page.click('#navbar .sec-people');
    await expect(page.locator('#view .person-card')).toHaveCount(2);
    const listAlone = await parts(page, '#view');
    await page.locator('#view .person-card', { hasText: 'Maya R.' }).click();
    await expect(page.locator('#view .person-name')).toHaveText('Maya R.');
    expect(await hashOf(page)).toMatch(/^#\/person\//);
    await expect(page.locator('html')).toHaveAttribute('data-beside', 'people');
    // The list: People, whole, a 480px column at the rail's right, her tile ringed.
    const list = await box(page, '#listPane');
    expect([list.x, list.w]).toEqual([104, 480]);
    expect(await parts(page, '#listPane')).toEqual(listAlone);
    await expect(page.locator('#listPane .person-card.is-open')).toHaveCount(1);
    await expect(page.locator('#listPane .person-card.is-open')).toContainText('Maya R.');
    const band = await box(page, '#listPane .band');
    expect([band.x, band.right]).toEqual([104, WIDE.width]);
    // Her page: beside it, under the band; no Back, More at the top right.
    const pane = await box(page, '#frame > .paper');
    expect(pane.x).toBe(584);
    expect(pane.y).toBeGreaterThanOrEqual(band.bottom);
    await expect(page.locator('#view .band-short a.ring-btn')).toBeHidden();
    await expect(page.locator('#view [data-band-more]')).toBeVisible();
    // Picture at the left with the name beside it; then the next move at the left and SO FAR at the right.
    const photo = await box(page, '#view .person-photo-btn');
    const name = await wordsBox(page, '#view .person-name');
    expect(name.x).toBeGreaterThanOrEqual(photo.right);
    expect(name.y).toBeLessThan(photo.bottom);
    const next = await box(page, '#view .person-next');
    const soFar = await box(page, '#view .so-far-head');
    expect(soFar.x).toBeGreaterThan(next.right);
    expect(Math.abs(soFar.y - next.y)).toBeLessThan(30);
    const paneParts = await parts(page, '#view');

    // Narrow: the phone's screen is her page alone, with Back to People.
    await page.setViewportSize(PHONE);
    await expect(page.locator('#listPane')).toBeHidden();
    await expect(page.locator('html')).not.toHaveAttribute('data-beside', /./);
    await expect(page.locator('#view .band-short a.ring-btn')).toBeVisible();
    expect(withoutBack(await parts(page, '#view'), 'People')).toEqual(paneParts);
    await expect(page.locator('#navbar .sec-people')).toHaveAttribute('aria-current', 'page');
    // Wide again: side by side again.
    await page.setViewportSize(WIDE);
    await expect(page.locator('#listPane .person-card.is-open')).toHaveCount(1);
    expect((await box(page, '#frame > .paper')).x).toBe(584);
    // Another tile: her page changes, the list stays.
    await page.locator('#listPane .person-card', { hasText: 'Jules M.' }).click();
    await expect(page.locator('#view .person-name')).toHaveText('Jules M.');
    await expect(page.locator('#listPane .person-card.is-open')).toContainText('Jules M.');
    // Escape: People alone.
    await page.keyboard.press('Escape');
    await expect.poll(() => hashOf(page)).toBe('#/people');
    await expect(page.locator('#listPane')).toBeHidden();
    await expect(page.locator('#view .person-card')).toHaveCount(2);
    // Narrow, on a person: Back goes to People, as on the phone.
    await page.locator('#view .person-card', { hasText: 'Maya R.' }).click();
    await expect(page.locator('#view .person-name')).toHaveText('Maya R.');
    await page.setViewportSize(PHONE);
    await page.click('#view .band-short a.ring-btn');
    await expect.poll(() => hashOf(page)).toBe('#/people');
    expect(problems).toEqual([]);
    await close();
  });

  test('beside Today the cards stand one under the other, each with its buttons, and a change on one side shows on the other', async ({ browser }, testInfo) => {
    const { page, problems, close } = await openRoundsWide(browser, testInfo);
    // With no person open, Today is as before: one card in front, the rest behind.
    await expect(page.locator('#view .stack .card.top')).toHaveCount(1);
    await expect(page.locator('#view .stack-col')).toHaveCount(0);
    const front = (await page.locator('#view .card.top .card-name').textContent()).trim();
    // Her page, the way a name on a sheet goes to it (a link to #/person/<id>).
    await page.click('#navbar .sec-people');
    const href = await page.locator('#view .person-card', { hasText: front }).getAttribute('href');
    await page.click('#navbar .sec-today');
    await expect(page.locator('#view .stack')).toBeVisible();
    await page.evaluate((h) => { location.hash = h; }, href);
    await expect(page.locator('#view .person-name')).toHaveText(front);
    await expect(page.locator('html')).toHaveAttribute('data-beside', 'today');
    await expect(page.locator('#navbar .sec-today')).toHaveAttribute('aria-current', 'page');
    // Every card, each with DONE, LATER and WRITE TO; hers ringed.
    const cards = page.locator('#listPane .stack-item');
    await expect(cards).toHaveCount(2);
    for (const i of [0, 1]) {
      await expect(cards.nth(i).locator('[data-card-done]')).toHaveText('Done');
      await expect(cards.nth(i).locator('[data-later]')).toHaveText('Later');
      await expect(cards.nth(i).locator('[data-write]')).toContainText('Write to');
    }
    const tops = await cards.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(tops[1]).toBeGreaterThan(tops[0] + 300);
    await expect(page.locator('#listPane .stack-item.is-open .card-name')).toHaveText(front);
    await expect(page.locator('#view .person-next-day-words')).toHaveText('Today');
    // LATER on her card: it leaves Today, and her page says tomorrow's the day.
    await page.locator('#listPane .stack-item.is-open [data-later]').click();
    await expect(page.locator('#listPane .stack-item')).toHaveCount(1);
    await expect(page.locator('#view .person-next-day-words')).not.toHaveText('Today');
    // A card opens the one sheet, as the card in front does on a phone; Escape shuts the sheet and her page stays.
    await page.locator('#listPane .stack-item [data-write]').click();
    await expect(page.locator('.sheet .one-said')).toBeVisible();
    await settle(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.sheet')).toHaveCount(0);
    expect(await hashOf(page)).toMatch(/^#\/person\//);
    await expect(page.locator('#listPane')).toBeVisible();
    // Scrolled, the cards go up under the band, never over it.
    await page.locator('#listPane .scroll').evaluate((el) => { el.scrollTop = 200; });
    expect(await page.evaluate(() => !!document.elementFromPoint(300, 40).closest('.band'))).toBe(true);
    // Escape again: Today alone, flipping through its cards as before.
    await page.keyboard.press('Escape');
    await expect.poll(() => hashOf(page)).toBe('#/today');
    await expect(page.locator('#listPane')).toBeHidden();
    await expect(page.locator('#view .stack .card.top')).toHaveCount(1);
    expect(problems).toEqual([]);
    await close();
  });
});

// ---------- Ref ----------
const putAll = (page, name, list) => page.evaluate(([n, rows]) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const t = req.result.transaction(n, 'readwrite'); rows.forEach((r) => t.objectStore(n).put(r)); t.oncomplete = () => { req.result.close(); ok(); }; };
}), [name, list]);

test('Ref on a wide window: a board has its tray at the left, the page in the middle and the tools above it', async ({ browser }, testInfo) => {
  const { page, problems, close } = await widePage(browser, testInfo, '/ref/#/boards', [() => localStorage.setItem('ref-notebook-tags', 'off')]);
  const now = new Date().toISOString();
  await putAll(page, 'boards', [{ id: 'b1', name: 'Test board', shape: 'letter-portrait', style: 'four', createdAt: now, updatedAt: now,
    pages: [{ template: 'lp-grid-4', images: [], title: 'Hello', text: 'Words' }, { template: 'lp-grid-4', images: [] }] }]);
  await page.goto('/ref/#/board/b1');
  // (Everything the first page asked for has come: loading again mid-way would cut a font off, which WebKit reports.)
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.reload();
  await page.waitForLoadState('networkidle').catch(() => {});
  await expect(page.locator('.editor .page')).toBeVisible();
  // The tray: a 372px column at the left, from under the band to the foot.
  const tray = await box(page, '.editor .tray-box');
  expect([tray.x, tray.w]).toEqual([0, 372]);
  expect(tray.bottom).toBe(WIDE.height);
  // The page: at the tray's right, as big as the height allows.
  const sheet = await box(page, '.editor .page');
  expect(sheet.x).toBeGreaterThan(tray.right);
  expect(sheet.h).toBeGreaterThan(600);
  expect(sheet.bottom).toBeLessThanOrEqual(WIDE.height);
  // Above it: the name, PAGE 1 OF 2 and ADD A PAGE at the left, the five tools at the right.
  const head = await box(page, '.editor .board-head');
  const tools = await box(page, '.editor .tools');
  expect(head.bottom).toBeLessThanOrEqual(sheet.y);
  expect(tools.bottom).toBeLessThanOrEqual(sheet.y);
  expect(head.x).toBeGreaterThan(tray.right);
  expect(tools.x).toBeGreaterThan(head.x + 200);
  await expect(page.locator('.editor .tools .tool')).toHaveText(['Layout', 'Text', 'Undo', 'More', 'Export']);
  await expect(page.locator('.editor [data-at]')).toHaveText('Page 1 of 2');
  // In the whole window, with its Back.
  await expect(page.locator('.editor .band-short a.ring-btn')).toBeVisible();
  // An empty box points at the tray where it is.
  const wideParts = await parts(page, '.screen.editor');
  expect(wideParts).toContain('Click a photo at the left');
  expect(wideParts).not.toContain('Tap a photo below');
  // PAGES is still a strip that goes sideways; a tap on a page goes to it.
  await page.locator('.editor .tray-head .chip', { hasText: 'Pages' }).click();
  const pageTiles = await page.locator('.editor .tray-page').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(pageTiles).size).toBe(1);
  // (A press held 420ms lifts a page to move it, and a slow machine can hold a click that long: tried again then.)
  await expect(async () => {
    await page.locator('.editor .tray-page[data-goto="1"]').click();
    await expect(page.locator('.editor [data-at]')).toHaveText('Page 2 of 2', { timeout: 1500 });
  }).toPass({ timeout: 15000 });
  await page.locator('.editor .tray-page').nth(0).click();
  await page.locator('.editor .tray-head .chip', { hasText: 'All' }).click();
  // The tools still open their sheets.
  await page.locator('.editor .tools [data-t="layout"]').click();
  await expect(page.locator('.sheet')).toBeVisible();
  await settle(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('.sheet')).toHaveCount(0);

  // Narrow: the phone's editor, the tray under the page, the tools along the foot; the same parts but for the hint's words.
  await page.setViewportSize(PHONE);
  await settle(page);
  const phoneTray = await box(page, '.editor .tray-box');
  const phoneSheet = await box(page, '.editor .page');
  expect(phoneTray.y).toBeGreaterThanOrEqual(phoneSheet.bottom);
  expect((await box(page, '.editor .tools')).y).toBeGreaterThanOrEqual(phoneTray.bottom - 1);
  const phoneParts = await parts(page, '.screen.editor');
  expect(phoneParts).toContain('Tap a photo below');
  expect(phoneParts.map((p) => (p === 'Tap a photo below' ? 'Click a photo at the left' : p))).toEqual(wideParts);
  expect(problems).toEqual([]);
  await close();
});

// ---------- Layouts ----------
test('Layouts on a wide window: a layout has its tray at the left and the tools above the pages', async ({ browser }, testInfo) => {
  const { page, problems, close } = await widePage(browser, testInfo, '/contact-sheet/#/contents');
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await settle(page);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await expect(page.locator('.tpl-pick-name').first()).toHaveText('Blank');
  await page.locator('[data-next]').click();
  await page.locator('[data-skip-title]').click(); // Title: none
  await page.locator('[data-later]').click(); // Photos: none yet
  await expect(page).toHaveURL(/#\/edit\//);
  await expect(page.locator('.strip-frames .fr')).toHaveCount(1);
  // The tray: a 372px column at the left; + PHOTOS on top of it.
  const tray = await box(page, '.editor > .tray');
  expect([tray.x, tray.w]).toEqual([0, 372]);
  expect(tray.bottom).toBeGreaterThan(WIDE.height - 24);
  await expect(page.locator('.editor .tray-add')).toBeVisible();
  // The pages: at its right. The tools: above them, at the right.
  const ws = await box(page, '.editor > .ws');
  const tools = await box(page, '.editor > .ed-tools');
  expect(ws.x).toBe(372);
  expect(tools.bottom).toBeLessThanOrEqual(ws.y);
  expect(tools.x).toBeGreaterThanOrEqual(372);
  const slide = await box(page, '.strip-frames .fr');
  expect(slide.x).toBeGreaterThan(372);
  expect(slide.bottom).toBeLessThanOrEqual(WIDE.height);
  // The name and the + that adds a slide, under the pages, on the pages' side.
  expect((await box(page, '.ed-name-btn')).x).toBeGreaterThan(372);
  const wideParts = await parts(page, '.editor');
  // A tool still works from up there.
  await page.locator('.ed-under [data-act="add-slide"]').click();
  await expect(page.locator('.sheet')).toContainText('New slide');
  await settle(page);
  await page.locator('.sheet button', { hasText: 'Full' }).first().click();
  await expect.poll(() => page.evaluate(() => window.__editor.p.slides)).toBe(2);
  await page.locator('.ed-tools .tool', { hasText: 'Undo' }).click();
  await expect.poll(() => page.evaluate(() => window.__editor.p.slides)).toBe(1);

  // Narrow: the phone's editor, the tray a row under the pages, the tools along the foot; the same parts.
  await page.setViewportSize(PHONE);
  await settle(page);
  const phoneTray = await box(page, '.editor > .tray');
  const phoneWs = await box(page, '.editor > .ws');
  const phoneTools = await box(page, '.editor > .ed-tools');
  expect(phoneTray.y).toBeGreaterThanOrEqual(phoneWs.bottom - 1);
  expect(phoneTools.y).toBeGreaterThanOrEqual(phoneTray.bottom - 1);
  expect(phoneTray.w).toBe(PHONE.width);
  expect(await parts(page, '.editor')).toEqual(wideParts);
  expect(problems).toEqual([]);
  await close();
});
