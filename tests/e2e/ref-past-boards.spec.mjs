// Ref's Past shoots, at the bottom of Mood boards (Starky, 23 Dec): a board
// moves there once every shoot it's on has been captured, opens as any board
// does, and can be used again: as a fresh copy, or sent to a new shoot,
// which brings it back up. Another device shows the same.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

const shoot = (o) => ({ title: '', category: 'portfolio_building', references: [], frameworkTags: [], talents: [], teamMembers: [], shotList: [], lightingSetups: [], archived: false, ...o });
const SHOOTS = [
  shoot({ id: 's1', title: 'Rooftop portraits', status: 'captured', date: '2026-11-07' }),
  shoot({ id: 's2', title: 'Winter portraits', status: 'planning', date: '2027-01-09' }),
];
const board = (id, name) => ({ id, name, shape: 'letter-portrait', style: 'four', createdAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:00:00.000Z', pages: [{ id: `${id}-1`, template: 'lp-text', title: name, text: '', images: [] }] });

async function open(browser, testInfo, opts = {}) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true, ...opts });
  await page.evaluate(async ({ shoots, boards }) => {
    localStorage.setItem('dailies_state_v1', JSON.stringify({ shoots, projects: [], journalEntries: [] }));
    await new Promise((ok) => {
      const req = indexedDB.open('ref-notebook');
      req.onsuccess = () => { const t = req.result.transaction('boards', 'readwrite'); boards.forEach((b) => t.objectStore('boards').put(b)); t.oncomplete = () => { req.result.close(); ok(); }; };
    });
    for (const [fromId, toId] of [['b1', 's1'], ['b2', 's2']]) {
      await window.DFData.saveLink({ fromApp: 'ref', fromId, toApp: 'the-eye', toId, type: 'moodboard', name: fromId, pageCount: 1, photoCount: 0, drawnAt: '2026-11-02T10:00:00.000Z', frozenAt: toId === 's1' ? '2026-11-07T10:00:00.000Z' : null, importedAt: null, pending: false });
    }
  }, { shoots: SHOOTS, boards: [board('b1', 'Rooftop'), board('b2', 'Winter'), board('b3', 'Loose')] });
  await page.reload();
  await expect(page.locator('[data-past]')).toBeVisible();
  return { ctx, page, problems };
}
const up = (page) => page.locator('.board-cards').first().locator('.card-name');
const past = (page) => page.locator('[data-past-body] .card-name');

test.describe("Ref: Past shoots", () => {
  test('a captured shoot\'s board waits there, folded shut; it stays open once opened, and the board opens', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo);
    await expect(up(page)).toHaveCount(2);
    await expect(page.locator('.list-head h2').first()).toHaveText('Boards 2');
    await expect(page.locator('[data-past]')).toHaveText('Past shoots 1');
    await expect(page.locator('[data-past]')).toHaveAttribute('aria-expanded', 'false');
    await expect(past(page)).toBeHidden();
    await page.locator('[data-past]').click();
    await expect(past(page)).toHaveText(['Rooftop']);
    await expect(past(page)).toBeVisible();
    await page.reload();
    await expect(past(page)).toBeVisible();
    await past(page).click();
    await expect(page).toHaveURL(/#\/board\/b1$/);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('Use it again says what it does, asks the name and shoot, then opens the copy', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo);
    await page.locator('[data-past]').click();
    await page.locator('[data-again]').click();
    const sheet = page.locator('.sheet-overlay .sheet');
    await expect(sheet.locator('.sheet-message')).toHaveText('This makes a copy of Rooftop, with the same pages and photos, to change for another shoot. The original stays in Past shoots, just as it was.');
    await page.waitForTimeout(500); // sheets ignore taps for their first 450ms
    await sheet.getByRole('button', { name: 'Continue' }).click();
    await expect(sheet.locator('input')).toHaveValue('Rooftop copy');
    await expect(sheet.locator('.send-name')).toHaveText(['No shoot yet', 'Winter portraits']);
    await expect(sheet.locator('[aria-checked="true"]')).toContainText('No shoot yet');
    await page.waitForTimeout(500);
    await sheet.locator('input').fill('Rooftop, winter');
    await sheet.getByRole('radio', { name: /Winter portraits/ }).click();
    await sheet.getByRole('button', { name: 'Make the copy' }).click();
    await expect(page).toHaveURL(/#\/board\/(?!b1$).+$/);
    await expect(page.locator('.toast')).toHaveText('On Winter portraits in The Eye');
    await page.goto('/ref/#/boards');
    await expect(up(page).first()).toHaveText('Rooftop, winter');
    await expect(page.locator('.board-card').first().locator('.flag')).toHaveText('For Winter portraits');
    await expect(past(page)).toHaveText(['Rooftop']);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('backing out of Use it again makes nothing; No shoot yet makes only the copy', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo);
    await page.locator('[data-past]').click();
    const start = async () => { await page.locator('[data-again]').click(); await page.waitForTimeout(500); };
    await start();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await start();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await expect(page.locator('.sheet-overlay')).toHaveCount(0);
    await expect(up(page)).toHaveCount(2);
    await start();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Make the copy' }).click();
    await expect(page).toHaveURL(/#\/board\/(?!b1$).+$/);
    await page.goto('/ref/#/boards');
    await expect(up(page)).toHaveCount(3);
    await expect(up(page).first()).toHaveText('Rooftop copy');
    expect(await page.evaluate(() => window.DFData.linksWhere({}).then((l) => l.length))).toBe(2);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('sending it to a new shoot brings it back up', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo);
    await page.locator('[data-past]').click();
    await page.locator('[data-more="b1"]').click();
    await page.waitForTimeout(500); // sheets ignore taps for their first 450ms
    await page.getByRole('button', { name: 'Send to shoot' }).click();
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: 'Send to Winter portraits' }).click();
    await page.locator('.sheet-overlay [data-done]').click({ delay: 50 });
    await expect(page.locator('[data-past]')).toHaveCount(0);
    await expect(up(page)).toHaveCount(3);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  // Starky, 23 Dec: on the Mac a captured shoot's board said Start a shoot
  // for them, since which board was on which shoot never left the phone.
  test('another device knows which boards are on captured shoots, before The Eye is opened there, and has their pictures', async ({ browser }, testInfo) => {
    test.setTimeout(120000);
    // Service workers blocked: in WebKit their requests get past the fake GitHub.
    const alone = { serviceWorkers: 'block' };
    const one = await open(browser, testInfo, alone);
    const gh = await fakeGitHub(one.ctx);
    const two = await freshPage(browser, testInfo, '/ref/#/boards', { returning: true, ...alone });
    await fakeGitHub(two.ctx, {}, gh);
    const withKey = (page) => page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
    // The first device: a picture for the past board, then Ref and The Eye each sync.
    await one.page.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = c.height = 20;
      const bytes = await (await new Promise((ok) => { c.toBlob(ok, 'image/jpeg'); })).arrayBuffer();
      const [l] = await window.DFData.linksWhere({ fromId: 'b1' });
      await window.DFData.saveLink(l, { cover: { type: 'image/jpeg', bytes }, pages: [{ type: 'image/jpeg', bytes }] });
    });
    await withKey(one.page);
    await one.page.reload();
    await expect.poll(() => gh.json('links/boards.json')?.data.links.length, { timeout: 20000 }).toBe(2);
    await one.page.goto('/the-eye/');
    await expect.poll(() => gh.json('the-eye/the-eye.json')?.data.shoots.length, { timeout: 20000 }).toBe(2);
    // The second, where only Ref has been opened.
    await withKey(two.page);
    await two.page.reload();
    await expect(two.page.locator('[data-past]')).toHaveText('Past shoots 1', { timeout: 30000 });
    await expect(up(two.page)).toHaveCount(2);
    await two.page.locator('[data-past]').click();
    await expect(past(two.page)).toHaveText(['Rooftop']);
    await expect(two.page.locator('[data-past-body] .flag')).toHaveText('For Rooftop portraits');
    await expect(two.page.locator('[data-again]')).toHaveCount(1);
    await expect.poll(() => two.page.evaluate(async () => {
      const [l] = await window.DFData.linksWhere({ fromId: 'b1' });
      const p = await window.DFData.linkPictures(l.id);
      return p ? p.pages.length : 0;
    }), { timeout: 20000 }).toBe(1);
    await one.ctx.close();
    await two.ctx.close();
  });
});
