// Ideas in Ref are Idea shoots in The Eye (Starky, 23 Dec). On two devices
// that sync: The Eye's own ideas come into Ref once, with their photo, and
// stay in The Eye; an idea added in Ref is a shoot in The Eye the next time
// it opens. Never two of either, whichever device opens first, and a shoot
// deleted in The Eye isn't made again.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

const OLD = `${Date.UTC(2026, 6, 22).toString(36)}abc123`; // an Idea shoot made in July
const LATER = `${Date.UTC(2027, 0, 5).toString(36)}abc123`; // one made after that one time

const shoots = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('dailies_state_v1') || '{}').shoots || []);
const refStore = (page, store) => page.evaluate((name) => new Promise((ok) => {
  const req = indexedDB.open('ref-notebook');
  req.onsuccess = () => { const g = req.result.transaction(name).objectStore(name).getAll(); g.onsuccess = () => { ok(g.result); req.result.close(); }; };
}), store);
const board = (page, id) => page.evaluate((key) => new Promise((ok) => {
  const req = indexedDB.open('starky-moodboards');
  req.onsuccess = () => { const g = req.result.transaction('images').objectStore('images').get(key); g.onsuccess = () => { ok((g.result || []).length); req.result.close(); }; };
}), id);

// The Eye with two ideas in it, one with a photo on its mood board.
const seedEye = (page) => page.evaluate(({ old, later }) => new Promise((ok) => {
  const shoot = (id, title, more) => ({ id, title, status: 'prospect', category: 'client', location: {}, talents: [], references: [], frameworkTags: [], moodboardComplete: false, teamRequired: '', ...more });
  localStorage.setItem('dailies_state_v1', JSON.stringify({ projects: [], journalEntries: [], frameworks: [],
    shoots: [shoot(old, 'wings beauty shoot', { premise: 'Cloth as a shawl', talents: [{ id: 't1', name: 'Nina Vale', socialHandles: [] }] }), shoot(later, 'made later')] }));
  const cv = document.createElement('canvas');
  cv.width = 400; cv.height = 500;
  cv.getContext('2d').fillRect(0, 0, 400, 500);
  const req = indexedDB.open('starky-moodboards', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('images');
  req.onsuccess = () => {
    const t = req.result.transaction('images', 'readwrite');
    t.objectStore('images').put([{ src: cv.toDataURL('image/jpeg', 0.8), caption: '' }], old);
    t.oncomplete = () => { req.result.close(); ok(); };
  };
}), { old: OLD, later: LATER });

async function device(browser, testInfo, gh) {
  const { ctx, page, problems } = await freshPage(browser, testInfo, '/ref/manifest.json', { returning: true, serviceWorkers: 'block' });
  const hub = await fakeGitHub(ctx, {}, gh);
  return { ctx, page, problems, hub };
}
const giveKey = (page) => page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);

test("The Eye's ideas come into Ref once, and Ref's ideas are shoots, the same on both devices", async ({ browser }, testInfo) => {
  test.setTimeout(150000);
  const phone = await device(browser, testInfo, null);
  const p = phone.page;
  await seedEye(p);
  await p.goto('/the-eye/');
  await giveKey(p);
  await p.reload();
  await expect.poll(() => phone.hub.json('the-eye/the-eye.json')?.data.shoots.length, { timeout: 20000 }).toBe(2);

  // Into Ref: the one made before, with its words, person and photo.
  await p.goto('/ref/#/ideas');
  const card = p.locator('.idea-card');
  await expect(card).toHaveCount(1, { timeout: 20000 });
  await expect(card.locator('.card-name')).toHaveText('wings beauty shoot');
  await expect(card.locator('.card-for')).toHaveText('For Nina Vale');
  await expect(card.locator('.card-meta')).toHaveText('1 photo');
  await card.locator('.card-words').click();
  await expect(p.locator('.idea-note')).toHaveValue('Cloth as a shawl');
  await expect(p.locator('.idea-shoot a')).toHaveText('wings beauty shoot');

  // A new idea in Ref, then The Eye.
  await p.goto('/ref/#/ideas');
  await p.click('[data-new-idea]');
  await p.waitForTimeout(500);
  await p.fill('.sheet input[name="v"]', 'street angel');
  await p.click('.sheet button[type="submit"]');
  await expect(p.locator('.idea-shoot')).toContainText('It becomes an Idea shoot in The Eye');
  await p.fill('.idea-note', 'Wings at night');
  await p.locator('.idea-note').blur();
  await expect.poll(() => phone.hub.json('ref/ref.json')?.data.ideas.map((i) => i.note).sort(), { timeout: 20000 }).toEqual(['Cloth as a shawl', 'Wings at night']);
  // Its photo, as the first idea has one: put on straight in Ref's own storage.
  await p.evaluate(() => new Promise((ok) => {
    const req = indexedDB.open('ref-notebook');
    req.onsuccess = () => {
      const s = req.result.transaction('ideas', 'readwrite').objectStore('ideas');
      s.getAll().onsuccess = (e) => {
        const [a, b] = ['wings beauty shoot', 'street angel'].map((n) => e.target.result.find((i) => i.name === n));
        s.put({ ...b, photoIds: a.photoIds }).onsuccess = () => { req.result.close(); ok(); };
      };
    };
  }));
  await p.goto('/the-eye/');
  await expect.poll(async () => (await shoots(p)).length, { timeout: 20000 }).toBe(3);
  const made = (await shoots(p)).find((s) => s.title === 'street angel');
  expect(made).toMatchObject({ status: 'prospect', premise: 'Wings at night' });
  await expect.poll(() => board(p, made.id)).toBe(1);
  const first = (await shoots(p)).find((s) => s.id === OLD);
  expect(first).toMatchObject({ refIdeaId: `shoot-${OLD}`, premise: 'Cloth as a shawl', status: 'prospect' });
  await expect.poll(() => phone.hub.json('the-eye/the-eye.json')?.data.shoots.length, { timeout: 20000 }).toBe(3);

  // The Mac opens Ref first, then The Eye: the same two ideas and three shoots.
  const mac = await device(browser, testInfo, phone.hub);
  const m = mac.page;
  await m.goto('/ref/#/ideas');
  await giveKey(m);
  await m.reload();
  await expect(m.locator('.idea-card')).toHaveCount(2, { timeout: 20000 });
  await m.goto('/the-eye/');
  await expect.poll(async () => (await shoots(m)).map((s) => s.id).sort(), { timeout: 20000 }).toEqual([OLD, LATER, made.id].sort());

  // Deleted on the Mac: still gone after both notebooks open again.
  await m.evaluate((id) => {
    const s = JSON.parse(localStorage.getItem('dailies_state_v1'));
    s.shoots = s.shoots.filter((x) => x.id !== id);
    localStorage.setItem('dailies_state_v1', JSON.stringify(s));
  }, made.id);
  await m.reload();
  await expect.poll(() => m.evaluate(() => window.DFSync && true)).toBe(true);
  await m.goto('/ref/#/ideas');
  await expect(m.locator('.idea-card')).toHaveCount(2, { timeout: 20000 });
  await m.goto('/the-eye/');
  await m.waitForTimeout(4000);
  expect((await shoots(m)).map((s) => s.id).sort()).toEqual([OLD, LATER].sort());
  expect((await refStore(m, 'ideas')).length).toBe(2);
  await phone.ctx.close();
  await mac.ctx.close();
});

test("On a wide window, an idea's name starts past its back button", async ({ browser }, testInfo) => {
  const { ctx, page } = await freshPage(browser, testInfo, '/ref/#/ideas', { returning: true });
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.reload();
  await page.click('[data-new-idea]');
  await page.waitForTimeout(500); // a sheet ignores taps in its first moments
  await page.fill('.sheet input[name="v"]', 'wings beauty shoot');
  await page.click('.sheet button[type="submit"]');
  const back = await page.locator('.band-short a, .band-short button').first().boundingBox();
  const name = await page.locator('.band-short .band-line b').boundingBox();
  expect(name.x).toBeGreaterThan(back.x + back.width);
  await page.screenshot({ path: testInfo.outputPath('idea-wide.png') });
  await ctx.close();
});
