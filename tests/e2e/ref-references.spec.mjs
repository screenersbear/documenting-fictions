// Ref, 23 Dec (Starky): his reference library, tags and all, comes to every
// device by sync. Its words are in ref/library.json, its pictures in packs
// (ref/data/reference-packs.js); only the pictures on screen are held.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

const HOW_MANY = 90;
const at = '2026-12-01T10:00:00.000Z';
const id = (i) => `r${String(i).padStart(3, '0')}`;
const tag = (tid, name) => ({ id: tid, name, from: 'references', createdAt: at, updatedAt: at });
const library = () => JSON.stringify({
  app: 'ref-library', version: 1, savedAt: at, from: 'Mac',
  data: {
    folders: [tag('t-cats', 'Cats'), tag('t-studio', 'Studio')],
    photos: Array.from({ length: HOW_MANY }, (_, i) => ({ id: `refpic-${id(i)}`, name: `cat ${i}`, width: 30, height: 40, shape: 'tall', palette: [], tone: 'warm', hue: 20, favorite: false, from: 'references', pack: `ref-library-1/000${1 + (i % 2)}`, folderIds: i < 3 ? ['t-cats', 't-studio'] : ['t-cats'], createdAt: at, updatedAt: at })),
  },
});
function pack(picture, n) {
  const mine = Array.from({ length: HOW_MANY }, (_, i) => i).filter((i) => 1 + (i % 2) === n);
  const head = Buffer.from(JSON.stringify(mine.map((i) => ({ id: id(i), size: picture.length }))));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return Buffer.concat([size, head, ...mine.map(() => picture)]);
}
const shown = (page) => page.locator('.grid .tile[data-i] img').evaluateAll((all) => all.filter((i) => i.src.startsWith('blob:') && i.naturalWidth > 1).length);

test('the references come in with their tags, and only the ones on screen are held', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/#/folders', { returning: true, serviceWorkers: 'block' });
  const picture = Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 30; c.height = 40; const x = c.getContext('2d'); x.fillStyle = '#C9A27A'; x.fillRect(0, 0, 30, 40); return c.toDataURL('image/jpeg').split(',')[1]; }), 'base64');
  const gh = await fakeGitHub(ctx, { 'ref/library.json': library() });
  for (const n of [1, 2]) gh.files[`packs/000${n}.bin`] = { raw: pack(picture, n), text: '', sha: `p${n}` };
  await page.setViewportSize({ width: 390, height: 664 });
  await page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
  await page.reload();
  problems.length = 0; // reloading cuts off icons still on their way

  // Tags: a part of their own, under his own tags.
  await expect(page.locator('.tag-refs-head h2')).toHaveText('From your references 2', { timeout: 20000 });
  await expect(page.locator('.tag-mine-head h2')).toHaveText('Your tags 0');
  await page.locator('.tag-refs-head').evaluate((el) => el.scrollIntoView());
  const cats = page.locator('.tag-row.refs', { hasText: 'Cats' });
  await expect(cats.locator('.tag-count')).toHaveText('90');

  // A tag: the pictures in view are real, the ones far down aren't read yet.
  await cats.click();
  await expect(page.locator('.grid .tile[data-i]')).toHaveCount(HOW_MANY);
  expect(await page.locator('.scroll.photos').evaluate((el) => el.scrollTop)).toBe(0); // from the top, however far down Tags was
  await expect.poll(() => shown(page), { timeout: 20000 }).toBeGreaterThan(5);
  const last = page.locator('.grid .tile[data-i] img').last();
  expect(await last.getAttribute('src')).toMatch(/^data:/);
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute('src', /^blob:/);
  await expect(page.locator('.grid .tile[data-i] img').first()).toHaveAttribute('src', /^data:/); // scrolled away: let go
  await expect(page.locator('.scan')).toBeHidden(); // the tagger leaves them alone

  // One opened full, made a favorite here, goes out to the other devices.
  await page.locator('.grid .tile[data-i]').last().click();
  await expect(page.locator('.viewer img').first()).toHaveAttribute('src', /^blob:/);
  await page.locator('.viewer [data-v=fav]').click();
  await page.keyboard.press('Escape');
  await expect.poll(() => gh.json('ref/library.json').data.photos.filter((p) => p.favorite).length, { timeout: 20000 }).toBe(1);
  // Each pack was fetched once, and no reference was asked for on its own.
  expect(gh.reads['packs/0001.bin']).toBe(1);
  expect(gh.reads['packs/0002.bin']).toBe(1);
  expect(Object.keys(gh.reads).filter((n) => n.startsWith('ref/photos/'))).toEqual([]);
  expect(problems).toEqual([]);
  await ctx.close();
});
