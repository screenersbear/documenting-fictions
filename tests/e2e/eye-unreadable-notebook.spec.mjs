// The Eye's saved notebook can't be read (24 Dec): it used to open empty, save
// over the copy it couldn't read, and sync the empty notebook as if every
// shoot had been deleted. Now the synced copy comes back, no device loses
// anything, and the copy that couldn't be read is kept.
import { test, expect } from '@playwright/test';
import { freshPage } from './_helpers.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

const FILE = 'the-eye/the-eye.json';
const KEY = 'dailies_state_v1';
const shoot = (id, title) => ({ id, title, category: 'test_shoot', status: 'editing', date: '2026-11-17', location: { name: '' }, references: [], frameworkTags: [],
  moodboardComplete: false, teamRequired: 'no', teamMembers: [], shotList: [], lightingSetups: [], archived: false, talents: [] });

test('an unreadable notebook takes the synced one back, and deletes nothing', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  // Service workers blocked: in WebKit their requests get past the fake GitHub.
  const { ctx, page } = await freshPage(browser, testInfo, '/the-eye/', { returning: true, serviceWorkers: 'block' });
  const gh = await fakeGitHub(ctx);
  // Before the page's code: seeded the first time, cut short the second.
  await ctx.addInitScript(({ KEY, shoots }) => {
    const opened = Number(sessionStorage.getItem('opened') || 0) + 1;
    sessionStorage.setItem('opened', opened);
    if (opened === 1) localStorage.setItem(KEY, JSON.stringify({ shoots, projects: [], journalEntries: [] }));
    if (sessionStorage.getItem('cut')) { sessionStorage.removeItem('cut'); localStorage.setItem(KEY, '{"shoots":[{"id":"k","ti'); }
  }, { KEY, shoots: [shoot('k', 'kristen lorello'), shoot('j', 'jane ramos')] });
  await page.goto('/the-eye/');
  await page.evaluate((repo) => window.DFSync.setSyncKey(repo, 'test-key'), REPO);
  await page.reload();
  const sent = () => (gh.json(FILE)?.data?.shoots || []).map((s) => s.id).sort();
  await expect.poll(sent, { timeout: 30000 }).toEqual(['j', 'k']);
  await page.evaluate(() => sessionStorage.setItem('cut', '1'));
  await page.reload();
  await expect(page.getByText("The Eye couldn't read what was saved here")).toBeVisible();
  await expect.poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}').shoots?.map((s) => s.id).sort(), KEY), { timeout: 30000 }).toEqual(['j', 'k']);
  expect(sent()).toEqual(['j', 'k']);
  expect(await page.evaluate((k) => localStorage.getItem(`${k}_unread`), KEY)).toBe('{"shoots":[{"id":"k","ti');
  await ctx.close();
});
