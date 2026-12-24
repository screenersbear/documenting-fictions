// The same shoot's people on two devices with sync on (24 Dec): the phone
// brought them in and thanked them; the Mac, opened later, used to bring them
// in again before its first sync, so there were two of each and the thank
// yous came back. Now it waits for the sync.
import { test, expect } from '@playwright/test';
import { openRounds, eyeShoot, opened, options } from './_rounds.mjs';
import { fakeGitHub, REPO } from './_rounds-github.mjs';

const FILE = 'rounds.json';
const people = (gh) => gh.json(FILE)?.data?.people || [];

// A device with sync on and nothing in Rounds yet, set aside.
async function device(browser, testInfo, shared = null) {
  // No service worker: in WebKit its requests would get past the fake GitHub.
  const { ctx, page } = await openRounds(browser, testInfo, '/rounds/', null, { serviceWorkers: 'block' });
  const gh = await fakeGitHub(ctx, {}, shared);
  const s = await options(page);
  await s.locator('[data-sync]').click();
  const setup = await opened(page, 'Turn on sync');
  await setup.locator('input[name="repo"]').fill(REPO);
  await setup.locator('input[name="token"]').fill('test-key');
  await setup.locator('[data-save]').click();
  await expect(page.locator('#toast')).toContainText('Sync is on.');
  await page.goto('about:blank');
  // Rounds opened with the shoot in The Eye there.
  const open = async () => { await ctx.addInitScript(eyeShoot); await page.goto('/rounds/#/people'); };
  return { ctx, page, gh, open };
}

test('a second device does not bring in the same people again', async ({ browser }, testInfo) => {
  test.setTimeout(90000);
  const phone = await device(browser, testInfo);
  const { gh } = phone;
  const mac = await device(browser, testInfo, gh);
  await phone.open();
  await expect.poll(() => people(gh).map((p) => p.name).sort(), { timeout: 30000 }).toEqual(['Jules M.', 'Maya R.']);
  await phone.ctx.close();
  // Thanked on the phone, with nothing more to do; Maya goes by her full name now.
  gh.change(FILE, (f) => ({ ...f, data: { ...f.data, people: f.data.people.map((p) => ({ ...p, next: null, name: p.name === 'Maya R.' ? 'Maya Rivera' : p.name, instagram: '', updatedAt: new Date().toISOString() })) } }));

  await mac.open();
  const heading = mac.page.locator('#view .list-head h2');
  await expect(heading).toHaveText('People 2', { timeout: 30000 });
  await mac.page.waitForTimeout(4000); // and its own sync after that
  await expect(heading).toHaveText('People 2');
  expect(people(gh).map((p) => [p.name, p.next]).sort()).toEqual([['Jules M.', null], ['Maya Rivera', null]]);
  await mac.ctx.close();
});
