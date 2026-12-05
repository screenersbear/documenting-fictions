// The Mac app's folder (mac/) kept to the rules that can be checked without a Mac: every Swift file is built,
// each has its note at the top and stays under 300 lines, the app's copy leaves out what the web page doesn't
// serve (and nothing it does), and Setup.command builds it. The app itself is checked on the Mac (npm run test:mac).
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const MAC = join(ROOT, 'mac');
const read = (name) => readFileSync(join(MAC, name), 'utf8');
const swiftFiles = () => readdirSync(MAC).filter((f) => f.endsWith('.swift'));
const lineCount = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
// The rsync patterns in not-in-app.txt (comments and blank lines left out).
const leftOut = () => read('not-in-app.txt').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

describe('the Mac app folder', () => {
  it('has the app, its build and its check', () => {
    for (const f of ['main.swift', 'files.swift', 'page.swift', 'downloads.swift', 'menus.swift', 'selftest.swift',
      'make-icon.swift', 'Info.plist', 'build.sh', 'check.sh', 'not-in-app.txt']) {
      expect(existsSync(join(MAC, f)), f).toBe(true);
    }
  });

  it('builds every Swift file of the app (the icon maker runs on its own)', () => {
    const build = read('build.sh');
    const app = swiftFiles().filter((f) => f !== 'make-icon.swift');
    expect(app.length).toBeGreaterThan(4);
    for (const f of app) expect(build, f).toContain(`mac/${f}`);
    expect(build).not.toContain('mac/make-icon.swift -framework');
    expect(build).toContain('xcrun swift mac/make-icon.swift');
  });

  it('keeps every Swift file under 300 lines with a note at the top', () => {
    for (const f of swiftFiles()) {
      const text = read(f);
      expect(lineCount(text), f).toBeLessThanOrEqual(300);
      expect(text.trimStart().startsWith('//'), f).toBe(true);
    }
  });

  it('leaves the tests, tools, notes and the Mac folder itself out of the app', () => {
    const out = leftOut();
    for (const p of ['/tests', '/tools', '/mac', '/node_modules', '.git', '*.md', '*.command', 'package.json']) {
      expect(out, p).toContain(p);
    }
  });

  it('never leaves out a notebook or the shelf', () => {
    const out = leftOut();
    for (const keep of ['ref', 'the-eye', 'contact-sheet', 'rounds', 'shared', 'built', 'index.html', 'app.js', 'sw.js',
      'styles', 'components', 'pages', 'data', 'manifest.json']) {
      expect(out, keep).not.toContain(keep);
      expect(out, keep).not.toContain(`/${keep}`);
    }
  });

  it('anchors folder names that could also be inside a notebook', () => {
    // "tests" or "tools" alone would also drop a notebook's own folder of that name.
    for (const p of leftOut()) {
      if (['tests', 'tools', 'mac', 'reports', 'mockups', 'node_modules'].includes(p.replace(/^\//, ''))) {
        expect(p.startsWith('/'), p).toBe(true);
      }
    }
  });

  it('draws its own window: no Mac title bar, its bar in Figtree (taste.md, own window out of full screen)', () => {
    const win = read('frame-window.swift');
    expect(win).toContain('styleMask: [.borderless, .resizable, .miniaturizable');
    expect(win).toContain('window.hasShadow = false');
    expect(read('main.swift')).not.toContain('styleMask: [.titled');
    expect(read('build.sh')).toContain('cp mac/Figtree.ttf mac/Figtree-OFL.txt "$NEW/Contents/Resources/"');
    expect(existsSync(join(MAC, 'Figtree.ttf'))).toBe(true);
    expect(read('selftest.swift')).toContain('frameChecks()');
  });

  it('fills in the version and the build on the app card', () => {
    const plist = read('Info.plist');
    expect(plist).toContain('<string>VERSION</string>');
    expect(plist).toContain('<string>BUILD</string>');
    expect(plist).toContain('com.starky.documenting-fictions');
    expect(read('build.sh')).toMatch(/sed -e "s\/VERSION\//);
  });

  it('is built by Setup.command into Applications, and opened only the first time', () => {
    const setup = readFileSync(join(ROOT, 'Setup.command'), 'utf8');
    expect(setup).toContain('APP="$HOME/Applications/Documenting Fictions.app"');
    expect(setup).toContain('mac/build.sh" "$APP"');
    expect(setup).toMatch(/if \[ "\$FIRST" = 1 \]; then\s+open "\$APP"/);
    expect(setup).not.toContain('Google Chrome');
  });

  it('is what App Hub installs and opens', () => {
    const hub = JSON.parse(readFileSync(join(ROOT, 'hub.json'), 'utf8'));
    expect(hub.kind).toBe('mac');
    expect(hub.app).toBe('~/Applications/Documenting Fictions.app');
    expect(hub.install).toBe('./Setup.command');
    expect(hub.runs).toContain('mac');
  });

  it('has an npm script that checks it on the Mac', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    expect(pkg.scripts['test:mac']).toBe('bash mac/check.sh');
    expect(pkg.scripts['test:all']).not.toContain('test:mac'); // GitHub's Linux machines can't build it
  });
});
