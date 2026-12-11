// @vitest-environment node
// tools/old-copy.mjs: each app's copy for Safari 12 (Starky's iPad mini 3, iOS 12) in old/, written from built/, and
// the check that every app's old/ folder is up to date.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { OLD_NOTE, RUNTIME, oldScript, oldCss, fixesScript, oldApp, staleOld, writeOld } from '../../../tools/old-copy.mjs';
import { findApps } from '../../../tools/join-files.mjs';
import { NO_FLEX_GAP } from '../../../tools/old-styles.mjs';

const ROOT = process.cwd();
// As in join.test.mjs: inside Stryker's sandbox the logic files carry mutants, so no old/ can match them there.
const MUTATING = !!process.env.STRYKER_MUTATOR_WORKER;

// Runs a script the way a page would, and gives back what it left on the page's window.
const run = (code, baseURI = 'https://site.test/ref/') => {
  const win = { document: { baseURI }, URL };
  win.window = win;
  runInNewContext(code, win);
  return win;
};

describe('every app in the suite', () => {
  it.each(MUTATING ? [] : findApps(ROOT))('%s: old/ matches built/ (run node tools/join.mjs if not)', (app) => {
    expect(staleOld(join(ROOT, app))).toEqual([]);
  });
  it('loads the fixes, each piece of them a file in tools/', () => {
    expect(RUNTIME).toEqual(['old-fixes.js', 'old-pointer.js', 'old-note.js']);
    for (const f of RUNTIME) expect(existsSync(join(ROOT, 'tools', f)), f).toBe(true);
  });
});

describe('oldScript', () => {
  it("writes today's syntax the long way, so Safari 12 can read it", () => {
    const code = oldScript('window.out = [window.a?.b ?? 2, (window.c ||= 3)]; class K { #p = 4; static q = 5; get p() { return this.#p; } } window.k = [new K().p, K.q];');
    for (const sign of ['?.', '??', '||=', '#p', 'static q']) expect(code, sign).not.toContain(sign);
    const win = run(code);
    expect(win.out).toEqual([2, 3]);
    expect(win.k).toEqual([4, 5]);
  });
  it('keeps a plain script plain: what it declares stays on the window', () => {
    const win = run(oldScript('var shared = 7;'));
    expect(win.shared).toBe(7);
    expect(oldScript('')).toBe('');
  });
  it('wraps a module bundle as one strict script, with its own address in built/', () => {
    const code = oldScript("window.where = new URL('../data/worker.js', import.meta.url).href; window.strict = (function () { return this === undefined; })(); var mine = 1;", true);
    expect(code).not.toContain('import.meta');
    const win = run(code, 'https://site.test/ref/');
    expect(win.where).toBe('https://site.test/ref/data/worker.js');
    expect(win.strict).toBe(true);
    expect(win.mine).toBeUndefined();
  });
});

describe('oldCss', () => {
  it('writes the stylesheet for Safari 12 and lists what the fixes do', () => {
    const { css, fixes } = oldCss('.a { inset: 0; display: flex; gap: 4px } .b:is(.c, .d) { touch-action: none } .e { aspect-ratio: 2 }');
    expect(css).toContain(NO_FLEX_GAP);
    expect(css).toContain('margin-left:4px');
    expect(css).toContain('top:0');
    expect(css).not.toMatch(/[{;]inset:/);
    expect(css).not.toContain(':is(');
    // lightningcss writes .b:is(.c,.d) both as :-webkit-any() and spelled out; either way the drag is held.
    expect([...new Set(fixes.touch.map((t) => t[1]))]).toEqual(['none']);
    expect(fixes.touch.map((t) => t[0])).toContain('.b.c,.b.d');
    expect(fixes.aspect).toEqual([['.e', 2, null]]);
  });
  it('lets lightningcss do the nesting and the prefixes first', () => {
    const { css } = oldCss('.a { & .b { color: red } } .c { user-select: none }');
    expect(css).toContain('.a .b{color:red}');
    expect(css).toContain('-webkit-user-select:none');
  });
  it('gives an empty stylesheet for nothing', () => {
    expect(oldCss('')).toEqual({ css: '\n', fixes: { aspect: [], touch: [], has: [], containers: [] } });
  });
});

describe('fixesScript', () => {
  it('writes the list for the fixes, then the fixes', () => {
    expect(fixesScript({ aspect: [], touch: [['.x', 'none']], has: [], containers: ['.p'] }, ['one();', 'two();']))
      .toBe(`// ${OLD_NOTE}\nwindow.DF_OLD_CSS = {"aspect":[],"touch":[[".x","none"]],"has":[],"containers":[".p"]};\none();\ntwo();`);
  });
  it("reads tools/'s fixes when given none", () => {
    const text = fixesScript({ aspect: [], touch: [], has: [], containers: [] });
    for (const f of RUNTIME) expect(text).toContain(readFileSync(join(ROOT, 'tools', f), 'utf8'));
  });
});

describe('an app of its own', () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'old-test-'));
    mkdirSync(join(dir, 'built'));
    writeFileSync(join(dir, 'files.txt'), 'built/shared.js\n  data/a.js\nbuilt/app.css\n  styles/a.css\nbuilt/markup.js\n  pages/a.html\nbuilt/app.js from app.js\n');
    writeFileSync(join(dir, 'built', 'shared.js'), 'var s = window.x ?? 1;\n');
    writeFileSync(join(dir, 'built', 'app.css'), '.a { inset: 0; touch-action: pan-x }\n');
    writeFileSync(join(dir, 'built', 'markup.js'), "// markup\n(function () { var here = document.currentScript; })();\n");
    writeFileSync(join(dir, 'built', 'app.js'), 'window.y = window.s?.t;\n');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('makes the fixes first, then each built file in old/: scripts written for Safari 12, markup as it is', () => {
    const files = oldApp(dir);
    expect(files.map((f) => f.out)).toEqual(['old/fixes.js', 'old/shared.js', 'old/app.css', 'old/markup.js', 'old/app.js']);
    const [fixes, shared, css, markup, app] = files.map((f) => f.text);
    expect(fixes).toContain('window.DF_OLD_CSS = {"aspect":[],"touch":[[".a","pan-x"]],"has":[],"containers":[]};');
    expect(shared.startsWith(`// ${OLD_NOTE}\n`)).toBe(true);
    expect(shared).not.toContain('??');
    expect(css.startsWith(`/* ${OLD_NOTE} */\n`)).toBe(true);
    expect(css).toContain('left:0');
    expect(markup).toBe(`// ${OLD_NOTE}\n// markup\n(function () { var here = document.currentScript; })();\n`);
    expect(app).not.toContain('?.');
    expect(app).toContain('use strict');
  });
  it('writes old/, says what changed, and leaves what is up to date alone', () => {
    expect(staleOld(dir)).toEqual(['old/fixes.js', 'old/shared.js', 'old/app.css', 'old/markup.js', 'old/app.js']);
    const first = writeOld(dir);
    expect(first.every((f) => f.changed)).toBe(true);
    expect(first[3]).toEqual({ out: 'old/markup.js', lines: 3, changed: true });
    expect(staleOld(dir)).toEqual([]);
    writeFileSync(join(dir, 'built', 'shared.js'), 'var s = 2;\n');
    expect(staleOld(dir)).toEqual(['old/shared.js']);
    const again = writeOld(dir);
    expect(again.filter((f) => f.changed).map((f) => f.out)).toEqual(['old/shared.js']);
    expect(readFileSync(join(dir, 'old', 'shared.js'), 'utf8')).toContain('var s=2');
  });
  it('takes away an old file no longer made, and pays no mind to .DS_Store', () => {
    writeOld(dir);
    writeFileSync(join(dir, 'old', 'gone.js'), 'x');
    writeFileSync(join(dir, 'old', '.DS_Store'), 'x');
    expect(staleOld(dir)).toEqual(['old/gone.js']);
    writeOld(dir);
    expect(existsSync(join(dir, 'old', 'gone.js'))).toBe(false);
    expect(existsSync(join(dir, 'old', '.DS_Store'))).toBe(true);
    expect(staleOld(dir)).toEqual([]);
  });
});
