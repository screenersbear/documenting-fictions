// Layouts (Starky, 30 Dec): two fingers turn the picked photo (a Tilt slider
// does on a computer), and the three-dot menu exports just this slide.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';

async function newLayout(browser, testInfo) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/contact-sheet/#/contents', { returning: true });
  await page.locator('.list-head .list-act', { hasText: 'New layout' }).click();
  await expect(page.locator('.sheet-guide')).toBeVisible();
  await page.waitForTimeout(500);
  await page.locator('.size-card[aria-label="Feed post 3:4"]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-next]').click();
  await page.locator('[data-skip-title]').click();
  await page.locator('[data-later]').click();
  await expect(page.locator('.strip-frames .fr')).toHaveCount(1);
  await page.waitForTimeout(500);
  // A second slide like the first, and a photo in each box: one red, one blue.
  await page.evaluate(async () => {
    const ed = window.__editor;
    const f = ed.p.frames[0];
    ed.p.slides = 2;
    ed.p.frames.push({ ...f, id: 'second', x: f.x + 1080, crop: { ...f.crop } });
    for (const [i, color] of ['#ff0000', '#0000ff'].entries()) {
      const c = document.createElement('canvas');
      c.width = 900; c.height = 1200;
      const g = c.getContext('2d');
      g.fillStyle = color;
      g.fillRect(0, 0, 900, 1200);
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/png'));
      ed.photos[color] = { id: color, projectId: ed.p.id, name: 'p.png', type: 'image/png', width: 900, height: 1200, preview: blob, previewW: 900, previewH: 1200, thumb: blob };
      ed.p.photoIds.push(color);
      Object.assign(ed.p.frames[i], { photoId: color, crop: { cx: 0.5, cy: 0.5, zoom: 1, rot: 0 } });
    }
    ed.render();
    ed.fitTo('one', 0);
    ed.commit();
  });
  return { ctx, page, problems };
}

// Two fingers r pixels either side of a point, turned `by` degrees in steps.
const twist = (page, { by, r = 60, dx = 0 }) => page.evaluate(({ by, r, dx }) => {
  const ws = document.querySelector('[data-ws]');
  const b = document.querySelector('.strip-frames .fr').getBoundingClientRect();
  const x = b.left + b.width / 2 + dx, y = b.top + b.height / 2;
  const at = (id, deg) => {
    const a = (deg * Math.PI) / 180 + (id === 71 ? Math.PI : 0);
    return { clientX: x + r * Math.cos(a), clientY: y + r * Math.sin(a) };
  };
  const send = (type, id, deg) => {
    const p = at(id, deg);
    const el = type === 'pointerdown' ? document.elementFromPoint(p.clientX, p.clientY) : ws;
    el.dispatchEvent(new PointerEvent(type, { ...p, pointerId: id, pointerType: 'touch', bubbles: true, isPrimary: id === 71 }));
  };
  send('pointerdown', 71, 0);
  send('pointerdown', 72, 0);
  for (let i = 1; i <= 20; i++) for (const id of [71, 72]) send('pointermove', id, (by * i) / 20);
  send('pointerup', 71, by);
  send('pointerup', 72, by);
}, { by, r, dx });

const crop = (page, i = 0) => page.evaluate((n) => ({ ...window.__editor.p.frames[n].crop }), i);

test('Layouts: two fingers turn the picked photo, and only the picked one', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  await twist(page, { by: 40 });
  expect((await crop(page)).rot).toBe(0); // nothing picked: the page zooms, as before
  await page.evaluate(() => window.__editor.fitTo('one', 0));

  await page.locator('.strip-frames .fr').first().click();
  await expect(page.locator('[data-sel]')).toBeVisible();
  await twist(page, { by: 38 });
  const turned = await crop(page);
  expect(turned.rot).toBeCloseTo(30, 0);
  expect(turned.zoom).toBeGreaterThanOrEqual(1); // still fills its box
  await expect(page.locator('.strip-frames .fr img').first()).toHaveAttribute('style', /rotate\((29|30)[.\d]*deg\)/);
  expect((await crop(page, 1)).rot).toBe(0);
  await expect(page.locator('.strip-guides .guide')).toHaveCount(0);

  // Undo puts it straight, and a pinch that hardly twists turns nothing.
  await page.locator('[data-act="undo"]').click();
  expect((await crop(page)).rot).toBe(0);
  await twist(page, { by: 6 });
  expect((await crop(page)).rot).toBe(0);
  expect(problems).toEqual([]);
  await ctx.close();
});

test('Layouts: the Tilt slider turns the photo and goes back to straight', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  await page.locator('.strip-frames .fr').first().click();
  await page.locator('[data-act="adjust"]').click();
  const tilt = page.getByRole('slider', { name: 'Photo tilt' });
  await tilt.fill('12.5');
  expect(await crop(page)).toMatchObject({ rot: 12.5, zoom: 1 });
  await expect(page.locator('[data-tilt-at]')).toHaveText('12.5°');
  await tilt.fill('-20');
  expect((await crop(page)).rot).toBe(340);
  await tilt.fill('0');
  expect((await crop(page)).rot).toBe(0);
  await tilt.fill('10');
  await page.locator('[data-act="rotate"]').click(); // Rotate still goes a quarter at a time
  expect((await crop(page)).rot).toBe(100);
  await page.locator('[data-act="fit"]').click(); // Fit shows all of it, straight
  expect((await crop(page)).rot).toBe(90);
  expect(problems).toEqual([]);
  await ctx.close();
});

for (const from of ['the layout menu', 'a picked box']) {
  test(`Layouts: Export just this slide, from ${from}`, async ({ browser }, testInfo) => {
    const { ctx, page, problems } = await newLayout(browser, testInfo);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
      window.__editor.showSlide(1);
    });
    if (from === 'a picked box') {
      await page.evaluate(() => window.__editor.select('second'));
      await page.locator('[data-act="frame-more"]').click();
    } else await page.locator('.ed-tools [data-act="more"]').click();
    await page.waitForTimeout(500);
    await expect(page.locator('.choice', { hasText: 'Export just this slide' })).toContainText('Only slide 2');
    await page.locator('.choice', { hasText: 'Export just this slide' }).click();
    const made = page.locator('.sheet-export .order-grid img');
    await expect(made).toHaveCount(1);
    await expect(made).toHaveAttribute('alt', 'slide 2');
    await expect(page.locator('.sheet-export .order-num')).toHaveText('2');
    await page.waitForTimeout(500);
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator('[data-save]').click()]);
    expect(file.suggestedFilename()).toMatch(/-02\.jpg$/);
    await expect(page.locator('.sheet-export')).toHaveCount(0);
    expect(problems).toEqual([]);
    await ctx.close();
  });
}

test('Layouts: with two slides side by side, the picked photo says which slide is meant', async ({ browser }, testInfo) => {
  const { ctx, page, problems } = await newLayout(browser, testInfo);
  for (const i of [0, 1]) {
    await page.evaluate((n) => { window.__editor.fitTo('all', 0); window.__editor.select(window.__editor.p.frames[n].id); }, i);
    await page.locator('[data-act="frame-more"]').click();
    await expect(page.locator('.choice', { hasText: 'Export just this slide' })).toContainText(`Only slide ${i + 1}`);
    await page.keyboard.press('Escape');
  }
  expect(problems).toEqual([]);
  await ctx.close();
});
