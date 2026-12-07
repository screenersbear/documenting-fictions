// Ref's board editor, 7 Dec (Starky): a board made from tags has them first
// in the tray, and the tag used last moves to the front; hold a photo and
// drag it onto another to swap them; every page in PAGES, held and dragged
// to move it; the text sheet's "Title + description" and "Additional text",
// an x on a picked text box, and the editor's own room while typing (Done
// on top); + PHOTOS asks: your library, or just this board. And New board's
// Split in four.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

const settle = (page) => page.waitForTimeout(500); // sheets ignore taps for their first 450ms
const photo = async (page, name) => {
  const url = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#C9A27A'; x.fillRect(0, 0, 300, 400); return c.toDataURL('image/jpeg', 0.8); });
  return { name, mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') };
};
const store = (page, name) => page.evaluate((n) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const g = req.result.transaction(n).objectStore(n).getAll(); g.onsuccess = () => { ok(g.result); req.result.close(); }; };
}), name);
const putAll = (page, name, list) => page.evaluate(([n, rows]) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const t = req.result.transaction(n, 'readwrite'); rows.forEach((r) => t.objectStore(n).put(r)); t.oncomplete = () => { req.result.close(); ok(); }; };
}), [name, list]);
const board = async (page) => (await store(page, 'boards')).find((b) => b.id === 'b1');

// Four photos in, two tags (Alpha: a, b; Zed: c, d), and a board made from Zed with two pages.
async function openBoard(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/folders', { returning: true });
  await ctx.addInitScript(() => localStorage.setItem('ref-notebook-tags', 'off'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-add]').click();
  await (await chooser).setFiles([await photo(page, 'a.jpg'), await photo(page, 'b.jpg'), await photo(page, 'c.jpg'), await photo(page, 'd.jpg')]);
  await expect.poll(async () => (await store(page, 'photos')).length, { timeout: 15000 }).toBe(4);
  const ps = (await store(page, 'photos')).sort((x, y) => x.name.localeCompare(y.name));
  const [a, b, c, d] = ps.map((p) => p.id);
  const now = new Date().toISOString();
  await putAll(page, 'folders', [{ id: 'alpha', name: 'Alpha', createdAt: now }, { id: 'zed', name: 'Zed', createdAt: now }]);
  await putAll(page, 'photos', ps.map((p, i) => ({ ...p, folderIds: [i < 2 ? 'alpha' : 'zed'] })));
  await putAll(page, 'boards', [{ id: 'b1', name: 'Test board', shape: 'letter-portrait', style: 'four', trayFirst: ['zed'], createdAt: now, updatedAt: now,
    pages: [{ template: 'lp-grid-4', images: [{ id: c, focal: [0.1, 0.1] }, { id: d }], title: 'Hello', text: 'Words' }, { template: 'lp-grid-4', images: [] }] }]);
  await page.goto('/ref/#/board/b1');
  await page.reload();
  await expect(page.locator('.editor .page')).toBeVisible();
  return { ctx, page, problems, ids: { a, b, c, d } };
}

test.describe('Ref: the board editor (7 Dec)', () => {
  test('the board\'s tags come first in the tray, and the one used last moves to the front', async ({ browser }, testInfo) => {
    const { ctx, page, ids } = await openBoard(browser, testInfo);
    const chips = page.locator('[data-tray-head] .chip');
    await expect(chips).toHaveText(['Pages', 'All', 'Zed', 'Incoming', 'Favorites', 'Alpha']);
    await page.locator('[data-source="alpha"]').click();
    await page.locator(`[data-photo="${ids.a}"]`).click();
    await expect(chips).toHaveText(['Pages', 'All', 'Alpha', 'Zed', 'Incoming', 'Favorites']);
    await expect(page.locator('[data-source="alpha"]')).toHaveClass(/on/);
    await expect.poll(async () => (await board(page)).trayFirst).toEqual(['alpha', 'zed']);
    await ctx.close();
  });

  test('hold a photo and drag it onto another: they swap', async ({ browser }, testInfo) => {
    const { ctx, page, ids } = await openBoard(browser, testInfo);
    const s0 = await page.locator('.page .slot[data-index="0"]').boundingBox();
    const s1 = await page.locator('.page .slot[data-index="1"]').boundingBox();
    await page.mouse.move(s0.x + s0.width / 2, s0.y + s0.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(600);
    await expect(page.locator('.swap-ghost')).toHaveCount(1);
    await page.mouse.move(s1.x + s1.width / 2 - 10, s1.y + s1.height / 2, { steps: 5 });
    await page.mouse.move(s1.x + s1.width / 2, s1.y + s1.height / 2, { steps: 2 });
    await expect(page.locator('.page .slot.swap-over')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.locator('.swap-ghost')).toHaveCount(0);
    await expect.poll(async () => (await board(page)).pages[0].images.slice(0, 2)).toEqual([{ id: ids.d }, { id: ids.c }]);
    // A quick tap still picks a spot.
    await page.locator('.page .slot[data-index="0"]').click();
    await expect(page.locator('.page .slot.sel')).toHaveCount(1);
    await ctx.close();
  });

  test('PAGES shows every page; hold one and drag it to move it', async ({ browser }, testInfo) => {
    const { ctx, page } = await openBoard(browser, testInfo);
    await page.locator('[data-source="pages"]').click();
    await expect(page.locator('.tray-page .tray-num')).toHaveText(['1', '2']);
    await expect(page.locator('.tray-page.blank')).toHaveCount(1);
    const t1 = await page.locator('.tray-page[data-goto="0"]').boundingBox();
    const t2 = await page.locator('.tray-page[data-goto="1"]').boundingBox();
    await page.mouse.move(t1.x + t1.width / 2, t1.y + t1.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(600);
    await page.mouse.move(t2.x + t2.width - 4, t2.y + t2.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => (await board(page)).pages.map((p) => p.title || '')).toEqual(['', 'Hello']);
    await expect(page.locator('[data-at]')).toHaveText('Page 2 of 2');
    await ctx.close();
  });

  test('Text: Title + description, Additional text; a picked box has an x; Done on top while typing', async ({ browser }, testInfo) => {
    const { ctx, page } = await openBoard(browser, testInfo);
    await page.locator('.tools [data-t="text"]').click();
    const sheet = page.locator('.sheet', { has: page.locator('h2', { hasText: 'Add text' }) });
    await expect(sheet.locator('.choice')).toContainText(['Title + description', 'Additional text']);
    await settle(page);
    await sheet.locator('.choice', { hasText: 'Title + description' }).click();
    // An editor of its own: no board name, page count or tools; Done first.
    await expect(page.locator('.editor.text-mode')).toHaveCount(1);
    await expect(page.locator('.board-head')).toBeHidden();
    await expect(page.locator('.tools')).toBeHidden();
    await expect(page.locator('.tpanel > *').first()).toHaveClass('tp-actions');
    await expect(page.locator('[data-body]')).toHaveAttribute('placeholder', 'Description');
    await page.locator('[data-tdone]').click();
    await expect(page.locator('.editor.text-mode')).toHaveCount(0);
    await expect(page.locator('.board-head')).toBeVisible();
    // Additional text adds a box; picked, its x deletes it.
    await page.locator('.tools [data-t="text"]').click();
    await settle(page);
    await sheet.locator('.choice', { hasText: 'Additional text' }).click();
    await page.locator('[data-note]').fill('A note');
    await page.locator('[data-tdone]').click();
    await expect.poll(async () => (await board(page)).pages[0].notes?.length).toBe(1);
    await page.locator('.page [data-box="0"]').click();
    await expect(page.locator('.page .tbox-x')).toHaveCount(1);
    await page.locator('.page .tbox-x').click();
    await expect.poll(async () => (await board(page)).pages[0].notes.length).toBe(0);
    // The page's own title and description go the same way.
    await page.locator('.page [data-box="main"]').click();
    await page.locator('.page .tbox-x').click();
    await expect.poll(async () => { const p = (await board(page)).pages[0]; return [p.title, p.text]; }).toEqual(['', '']);
    await ctx.close();
  });

  test('+ PHOTOS asks: just this board keeps them out of the library', async ({ browser }, testInfo) => {
    const { ctx, page } = await openBoard(browser, testInfo);
    await page.locator('.tools [data-t="text"]').waitFor();
    const chooser = page.waitForEvent('filechooser');
    await page.locator('[data-tray-add]').click();
    await (await chooser).setFiles([await photo(page, 'e.jpg'), await photo(page, 'f.jpg')]);
    const ask = page.locator('.sheet', { has: page.locator('h2', { hasText: 'Where should these 2 photos go?' }) });
    await expect(ask.locator('.choice')).toContainText(['Add to your library', 'Just this board']);
    await settle(page);
    await ask.locator('.choice', { hasText: 'Just this board' }).click();
    await expect.poll(async () => (await store(page, 'photos')).filter((p) => p.boardOnly === 'b1').length, { timeout: 15000 }).toBe(2);
    await expect(page.locator('[data-source="this-board"]')).toHaveClass(/on/);
    await expect(page.locator('[data-tray] [data-photo]')).toHaveCount(2);
    await expect.poll(async () => (await board(page)).pages[0].images.filter(Boolean).length).toBe(4);
    // Not in the library: All photos still has the four.
    await page.goto('/ref/#/folders');
    await expect(page.locator('.tag-photos-head h2 span')).toHaveText('4');
    await ctx.close();
  });

  test('+ PHOTOS, Add to your library: in, then tagged', async ({ browser }, testInfo) => {
    const { ctx, page } = await openBoard(browser, testInfo);
    const chooser = page.waitForEvent('filechooser');
    await page.locator('[data-tray-add]').click();
    await (await chooser).setFiles([await photo(page, 'e.jpg')]);
    const ask = page.locator('.sheet', { has: page.locator('h2', { hasText: 'Where should this photo go?' }) });
    await settle(page);
    await ask.locator('.choice', { hasText: 'Add to your library' }).click();
    const tag = page.locator('.sheet', { has: page.locator('h2', { hasText: 'Tag the new photo' }) });
    await expect(tag).toBeVisible({ timeout: 15000 });
    await settle(page);
    await tag.locator('.tick', { hasText: 'Alpha' }).click();
    await tag.locator('[data-save]').click();
    await expect.poll(async () => (await store(page, 'photos')).filter((p) => p.name === 'e' && p.folderIds.includes('alpha') && !p.boardOnly).length).toBe(1);
    await ctx.close();
  });

  test('New board offers Split in four', async ({ browser }, testInfo) => {
    const { ctx, page } = await freshPage(browser, testInfo, '/ref/#/new', { returning: true });
    for (let i = 0; i < 4 && !(await page.locator('[data-style="four"]').count()); i++) { await page.locator('[data-next]').click(); await page.waitForTimeout(300); }
    await expect(page.locator('[data-style="four"]')).toBeVisible();
    await expect(page.locator('[data-style="four"]')).toContainText('Split in four');
    await ctx.close();
  });
});
