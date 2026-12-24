// The section bar shows as soon as a notebook opens, installed on an iPhone
// too (Starky, 29 Nov: its marks didn't show right away on a cold open; Ref
// first, then the others). Installed, each bar used to wait unseen until
// iOS had measured the screen, even when nothing was wrong with it. Now it
// only waits while iOS is put right on a screen it has left short (so it
// never shows high and drops, 12 Nov), and never longer than 1.5 s.
// The shelf's bar works the same. Layouts has no section bar.
//
// Here the page is an iPhone home-screen app: an iPhone's user agent and
// navigator.standalone, and the rules for an installed app turned on (a
// browser test can't be one, so "(display-mode: standalone)" in the
// stylesheet is read as "all"). A short screen is one whose real height is
// 100px more than the page's (iOS 26 can open the app like that).
import { test, expect } from '@playwright/test';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const BARS = [["the shelf's", '/', '.shelf-bar'], ["Ref's", '/ref/', '.nav-bar'], ["The Eye's", '/the-eye/', '.tabbar'], ["Rounds'", '/rounds/', '.nav-bar']];
const SEEN = { 'df-suite-welcomed-ref': '1', 'df-suite-welcomed-the-eye': '1', 'df-suite-welcomed-rounds': '1', 'rounds-intro-seen': '1', 'ref-notebook-intro-seen': '1', 'ref-ask-new-photos': 'off', dailies_seen_photographer_prompt_v1: '1' };

// Opens the notebook as an installed app and notes, every frame for 2.5 s
// from the first one with the bar's marks in it (drawn by the notebook's own
// script, as it starts), whether the bar could be seen.
// `busy`: the phone is slow as it opens, so what should run soon runs 400 ms later.
async function watchBar(browser, path, bar, { short, busy = false }) {
  const viewport = { width: 390, height: 664 };
  const ctx = await browser.newContext({ viewport, screen: { width: 390, height: viewport.height + (short ? 100 : 0) }, userAgent: IPHONE, serviceWorkers: 'block' });
  await ctx.route('**/built/app.css', async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replaceAll('(display-mode: standalone)', 'all') });
  });
  await ctx.addInitScript(({ bar, seen }) => {
    for (const [k, v] of Object.entries(seen)) localStorage.setItem(k, v);
    Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true });
    window.__bar = [];
    let first = 0;
    const frame = (t) => {
      const el = document.querySelector(bar);
      if (el && el.children.length) {
        if (!first) first = t;
        const s = getComputedStyle(el);
        window.__bar.push({ at: Math.round(t - first), seen: s.visibility !== 'hidden' && s.opacity !== '0' && s.display !== 'none' });
      }
      if (!first || t - first < 2500) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, { bar, seen: SEEN });
  if (busy) await ctx.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = (fn, ms = 0, ...rest) => real(fn, ms <= 120 ? 400 : ms, ...rest);
  });
  const page = await ctx.newPage();
  await page.goto(path);
  await expect.poll(() => page.evaluate(() => window.__bar.length && window.__bar[window.__bar.length - 1].at >= 2400), { timeout: 10_000 }).toBe(true);
  const frames = await page.evaluate(() => window.__bar);
  await ctx.close();
  return frames;
}

for (const [name, path, bar] of BARS) {
  test(`installed on an iPhone, ${name} bar shows from the first frame`, async ({ browser }) => {
    const frames = await watchBar(browser, path, bar, { short: false });
    expect(frames.filter((f) => !f.seen), 'frames with the bar unseen').toEqual([]);
  });
  test(`installed on an iPhone that opens it short, ${name} bar shows within 1.5 s and stays`, async ({ browser }) => {
    const frames = await watchBar(browser, path, bar, { short: true });
    expect(frames.filter((f) => !f.seen && f.at > 1600), 'frames with the bar unseen after 1.6 s').toEqual([]);
  });
  // The 1.5 s count from the first moment the bar is held back. Asked again as
  // the page settles, they used to start over, so a slow phone hid it longer.
  test(`installed on a busy iPhone that opens it short, ${name} bar still shows within 1.5 s`, async ({ browser }) => {
    const frames = await watchBar(browser, path, bar, { short: true, busy: true });
    expect(frames.filter((f) => !f.seen && f.at > 1600), 'frames with the bar unseen after 1.6 s').toEqual([]);
  });
}
