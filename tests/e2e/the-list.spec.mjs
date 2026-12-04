// The list (round 2, list/, Starky 29 Nov): what's pending in every notebook
// and the shelf, behind one button in each band (in the Notebooks button's
// place) and beside the shelf's magnifier; your own items, ticked off with
// DONE / NOT YET in the row; a notebook's rows open where they live. The
// way back to the notebooks moved to the glyph at the left of the section
// bar (Layouts: a slim bar), with a one-time note; a notebook on its own
// has the list but no way back.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { freshPage } from './_helpers.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// At 390 x 844; the iPhone keeps its own screen (resizing an emulated phone
// leaves its layout at the old height, where nothing below it can be tapped).
async function open(browser, testInfo, path, opts = { returning: true }) {
  const r = await freshPage(browser, testInfo, path, opts);
  if (!testInfo.project.use.isMobile) await r.page.setViewportSize({ width: 390, height: 844 });
  return r;
}
const sheet = (page) => page.locator('.pl-sheet');
const listButton = (page) => page.locator('[data-pending]:visible').first();

test.describe('the list', () => {
  test('on the shelf: a tick with nothing pending; add your own, tick it, NOT YET, then DONE', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo, '/');
    const btn = page.locator('.shelf-pending');
    await expect(btn).toHaveAttribute('aria-label', 'Pending: nothing');
    const pos = await btn.boundingBox();
    const glass = await page.locator('#searchBtn').boundingBox();
    expect(Math.round(pos.x + pos.width)).toBe(Math.round(glass.x)); // right beside the magnifier
    await btn.click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).locator('.pl-empty-title')).toHaveText('Nothing pending.');
    await expect(sheet(page).locator('.pl-empty-line')).toHaveText('What needs you in any notebook shows up here on its own.');
    const field = sheet(page).locator('.pl-add input');
    await expect(field).not.toBeFocused(); // no keyboard until asked for
    await expect(sheet(page).locator('.pl-add-btn')).toBeHidden();
    await field.fill('Call the print shop');
    await expect(sheet(page).locator('.pl-add-btn')).toBeVisible();
    await field.press('Enter');
    await expect(field).toHaveValue('');
    await expect(sheet(page).locator('.pl-group[data-group="yours"] .pl-title')).toHaveText(['Call the print shop']);
    await expect(btn).toHaveAttribute('aria-label', 'Pending: 1 thing');
    await expect(btn.locator('.pl-n')).toHaveText('1');
    // Ticking asks in the row; NOT YET clears the tick.
    await sheet(page).locator('[data-tick]').click();
    await expect(sheet(page).locator('.pl-ask > span')).toHaveText('Done with this one?');
    await sheet(page).locator('[data-not-yet]').click();
    await expect(sheet(page).locator('.pl-ask')).toHaveCount(0);
    await expect(sheet(page).locator('.pl-yours')).toHaveCount(1);
    // DONE takes it off for good.
    await sheet(page).locator('[data-tick]').click();
    await sheet(page).locator('[data-done]').click();
    await expect(sheet(page).locator('.pl-empty')).toBeVisible();
    await expect(btn).toHaveAttribute('aria-label', 'Pending: nothing');
    expect(await page.evaluate(() => localStorage.getItem('df-yours'))).toBe('[]');
    await sheet(page).locator('.pl-close').click();
    await expect(sheet(page)).toHaveCount(0);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('counts everything everywhere, groups it by notebook, and a row opens its notebook where it lives', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo, '/');
    await page.evaluate(async (day) => {
      localStorage.setItem('df-yours', JSON.stringify([{ id: 'y1', title: 'Order backdrop paper', at: '' }]));
      localStorage.setItem('df-waiting-the-eye', JSON.stringify({ at: '', items: [{ title: 'Holiday portraits', line: 'Past its deadline', from: day, late: '2020-01-01', params: { shoot: 'gone' } }] }));
      await window.DFData.saveLink({ id: 'h1', type: 'finals', fromApp: 'the-eye', toApp: 'contact-sheet', title: 'Rooftop portraits', postIds: ['a', 'b'] });
    }, today());
    await page.reload();
    await expect(page.locator('.shelf-pending')).toHaveAttribute('aria-label', 'Pending: 3 things');
    await page.locator('.shelf-pending').click();
    await expect(sheet(page).locator('.pl-top h2')).toHaveText('Pending3');
    await expect(sheet(page).locator('.pl-head h3')).toHaveText(['Yours', 'The Eye', 'Layouts']); // the shelf's order
    await expect(sheet(page).locator('.pl-group[data-group="the-eye"] .pl-line')).toHaveClass(/pl-late/);
    await expect(sheet(page).locator('.pl-group[data-group="the-eye"] .pl-line')).toContainText('days past its deadline');
    await expect(sheet(page).locator('.pl-group[data-group="yours"] [data-open]')).toHaveCount(0); // only your own rows have a box
    await expect(sheet(page).locator('.pl-group[data-group="contact-sheet"] [data-tick]')).toHaveCount(0);
    // The hand-off opens Layouts on the page its slip is on.
    await sheet(page).locator('.pl-group[data-group="contact-sheet"] .pl-row').click();
    await expect(page).toHaveURL(/\/contact-sheet\/#\/contents$/);
    await expect(listButton(page)).toHaveAttribute('aria-label', 'Pending: 3 things');
    // In a notebook, its own group comes first after yours; another's row opens that notebook.
    await listButton(page).click();
    await expect(sheet(page).locator('.pl-head h3')).toHaveText(['Yours', 'Layouts', 'The Eye']);
    await sheet(page).locator('.pl-group[data-group="the-eye"] .pl-row').click();
    await expect(page).toHaveURL(/\/the-eye\//);
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test("a notebook's own row opens there, without leaving it", async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo, '/rounds/#/people');
    await page.evaluate(() => window.DFData.saveLink({ id: 'p1', type: 'post-people', fromApp: 'contact-sheet', toApp: 'rounds', title: 'Rooftop', people: [] }));
    await expect(listButton(page)).toHaveAttribute('aria-label', 'Pending: 1 thing');
    await listButton(page).click();
    await expect(sheet(page).locator('.pl-head h3')).toHaveText(['Rounds']);
    await sheet(page).locator('.pl-row').click();
    await expect(sheet(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/rounds\/#\/today$/);
    expect(problems).toEqual([]);
    await ctx.close();
  });
});

test.describe('the way back to the notebooks', () => {
  for (const [nb, path] of [['ref', '/ref/#/boards'], ['rounds', '/rounds/#/today'], ['the-eye', '/the-eye/']]) {
    test(`${nb}: the glyph at the left of the section bar, a divider, and back to the shelf`, async ({ browser }, testInfo) => {
      const { ctx, page, problems } = await open(browser, testInfo, path);
      const glyph = page.locator('.way-back:visible');
      await expect(glyph).toHaveCount(1);
      await expect(glyph).toHaveAttribute('aria-label', 'Back to your notebooks');
      const g = await glyph.boundingBox();
      expect(Math.round(g.x)).toBe(0);
      expect(Math.round(g.width)).toBe(44);
      const rule = await page.locator('.way-back-rule:visible').boundingBox();
      expect(Math.round(rule.height)).toBe(36);
      expect(rule.x).toBeGreaterThanOrEqual(g.x + g.width);
      await expect(page.locator('.band [data-books], .band #shutBookBtn')).toHaveCount(0);
      // Back to the shelf, which takes ?from= off its address as it arrives.
      await Promise.all([page.waitForRequest((r) => r.url().includes(`/?from=${nb}`)), glyph.click()]);
      await expect(page.locator('#shelf')).toBeVisible();
      expect(problems).toEqual([]);
      await ctx.close();
    });
  }

  test('Layouts: a slim bar of its own under the home page, which stops above it', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo, '/contact-sheet/#/contents');
    const bar = page.locator('.way-back-bar');
    await expect(bar).toBeVisible();
    const b = await bar.boundingBox();
    expect(Math.round(b.y + b.height)).toBe(await page.evaluate(() => document.documentElement.clientHeight));
    const toc = await page.locator('.toc-page').boundingBox();
    expect(Math.round(toc.y + toc.height)).toBeLessThanOrEqual(Math.round(b.y));
    await expect(bar.locator('.way-back-rule')).toHaveCount(0);
    await Promise.all([page.waitForRequest((r) => r.url().includes('/?from=contact-sheet')), bar.locator('.way-back').click()]);
    await expect(page.locator('#shelf')).toBeVisible();
    expect(problems).toEqual([]);
    await ctx.close();
  });

  test('the one-time note: once per notebook, put away by any tap, never with the first visit', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo, '/', { returning: false });
    await page.evaluate(() => { localStorage.setItem('df-suite-welcomed-ref', '1'); localStorage.setItem('ref-ask-new-photos', 'off'); });
    await page.goto('/ref/#/boards');
    const note = page.locator('.way-back-note');
    await expect(note).toBeVisible();
    await expect(note).toHaveText('Your notebooksThe way back is down here now. Swiping right still works.');
    const hair = await page.locator('.way-back-hair').boundingBox();
    const g = await page.locator('.way-back svg').boundingBox();
    expect(Math.abs(hair.x + 0.5 - (g.x + g.width / 2))).toBeLessThan(1); // the hairline runs down to the glyph
    await page.mouse.click(200, 400);
    await expect(note).toHaveCount(0);
    await page.reload();
    await page.waitForTimeout(1200);
    await expect(note).toHaveCount(0);
    // A notebook opened for the first time has the welcome, which says the same: no note.
    await page.goto('/rounds/#/today');
    await page.waitForTimeout(1500);
    await expect(note).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('df-way-back-seen-rounds'))).toBe('1');
    expect(problems).toEqual([]);
    await ctx.close();
  });
});

test.describe('a notebook on its own', () => {
  let path = '';
  test.beforeAll(({ browserName }, testInfo) => {
    const dir = `reports/standalone/${testInfo.project.name}-${browserName}-${testInfo.workerIndex}-list/contact-sheet`;
    execFileSync('python3', ['tools/sync.py', 'export', 'contact-sheet', dir, '--force'], { cwd: ROOT, stdio: 'pipe' });
    path = `/${dir}/`;
  });

  test('has the list, its own list of yours, and no way back', async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await open(browser, testInfo, `${path}#/contents`);
    await page.evaluate(() => localStorage.setItem('df-yours', JSON.stringify([{ id: 'x', title: "The suite's", at: '' }])));
    await page.reload();
    await expect(page.locator('.way-back, .way-back-bar, .way-back-note')).toHaveCount(0);
    const btn = listButton(page);
    await expect(btn).toHaveAttribute('aria-label', 'Pending: nothing'); // the suite's own items aren't here
    await btn.click();
    await sheet(page).locator('.pl-add input').fill('Order frames');
    await sheet(page).locator('.pl-add input').press('Enter');
    await expect(btn).toHaveAttribute('aria-label', 'Pending: 1 thing');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('df-yours-contact-sheet')).map((x) => x.title))).toEqual(['Order frames']);
    expect(problems).toEqual([]);
    await ctx.close();
  });
});
