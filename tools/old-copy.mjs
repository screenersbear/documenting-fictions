// THE COPY FOR AN OLDER IPAD (Starky, 2026-12-10: "Can this app run well on my iPad ... just like you did for the
// stickers app"; his iPad mini 3 stops at iOS 12, Safari 12). Beside each app's built/ folder, old/ holds the same
// files written so Safari 12 can read them:
// - each built script, with today's syntax (?., ??, ||=, class fields) written the long way by esbuild; a module
//   bundle (built/app.js from app.js) becomes one plain script, since Safari 12 can't start modules this way;
// - the built stylesheet, through lightningcss (prefixes, colours, nesting), then tools/old-styles.mjs;
// - old/fixes.js: what Safari 12 lacks, done in code (tools/old-fixes.js, old-pointer.js, old-note.js), with the list
//   the stylesheet left for them.
// The markup pieces (built/markup.js) are plain enough already and are copied as they are, so they still come before
// the app that needs them. tools/join.mjs writes old/ after built/; a switch at the top of each index.html loads old/ only in a browser that can't read today's code (or with
// ?old in the address), and today's browsers never load it.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { transform } from 'lightningcss';
import { readList } from './join-files.mjs';
import { oldStyles } from './old-styles.mjs';

export const OLD_NOTE = 'Made by tools/join.mjs (tools/old-copy.mjs) from built/: the copy Safari 12 (iOS 12) can read. Never edit it.';
const TOOLS = dirname(fileURLToPath(import.meta.url));
export const RUNTIME = ['old-fixes.js', 'old-pointer.js', 'old-note.js'];

// A built script written for Safari 12. A module bundle is wrapped as one strict plain script; where it asked for
// its own address (import.meta.url, for a worker beside it) it gets built/app.js's.
export function oldScript(text, module = false) {
  const code = module
    ? `(function () {\n'use strict';\nvar __dfModuleUrl = new URL('built/app.js', document.baseURI).href;\n${text}\n})();\n`
    : String(text);
  const out = transformSync(code, {
    // A plain script's own names stay the page's, so the helpers it gets keep their long names (__privateGet …):
    // short ones would land on the window too and could take a name another script uses.
    loader: 'js', target: 'safari12', minifyWhitespace: true, minifySyntax: true, minifyIdentifiers: module,
    legalComments: 'none', charset: 'utf8', logLevel: 'silent',
    define: module ? { 'import.meta.url': '__dfModuleUrl' } : {},
    // esbuild counts Safari 12 out for destructuring over an edge case the app never meets; Safari 10 on reads it.
    supported: { destructuring: true },
  });
  return out.code;
}

// A built stylesheet written for Safari 12: { css, fixes }.
export function oldCss(text) {
  const { code } = transform({ filename: 'app.css', code: Buffer.from(String(text)), minify: true, targets: { safari: 12 << 16 }, errorRecovery: true });
  return oldStyles(code.toString());
}

// old/fixes.js: the list the stylesheets left, then the fixes that read it.
export function fixesScript(fixes, runtime = RUNTIME.map((f) => readFileSync(join(TOOLS, f), 'utf8'))) {
  return `// ${OLD_NOTE}\nwindow.DF_OLD_CSS = ${JSON.stringify(fixes)};\n${runtime.join('\n')}`;
}

// Every file of the app's old copy, made fresh from its built/ folder: [{ out, text }].
export function oldApp(appDir) {
  const fixes = { aspect: [], touch: [], has: [], containers: [] };
  const files = [];
  for (const { out, kind } of readList(readFileSync(join(appDir, 'files.txt'), 'utf8'))) {
    const text = readFileSync(join(appDir, out), 'utf8');
    const name = out.replace(/^built\//, 'old/');
    if (kind === 'markup') {
      files.push({ out: name, text: `// ${OLD_NOTE}\n${text}` });
    } else if (kind === 'styles') {
      const made = oldCss(text);
      for (const k of Object.keys(fixes)) fixes[k].push(...made.fixes[k]);
      files.push({ out: name, text: `/* ${OLD_NOTE} */\n${made.css}` });
    } else {
      files.push({ out: name, text: `// ${OLD_NOTE}\n${oldScript(text, kind === 'modules')}` });
    }
  }
  return [{ out: 'old/fixes.js', text: fixesScript(fixes) }, ...files];
}

const oldNow = (appDir) => (existsSync(join(appDir, 'old')) ? readdirSync(join(appDir, 'old')).filter((f) => f !== '.DS_Store').map((f) => `old/${f}`) : []);
const isFresh = (appDir, { out, text }) => existsSync(join(appDir, out)) && readFileSync(join(appDir, out), 'utf8') === text;
const unlisted = (appDir, fresh) => oldNow(appDir).filter((f) => !fresh.some(({ out }) => out === f));

// The old copy's files that don't match built/: out of date, missing, or no longer made.
export function staleOld(appDir) {
  const fresh = oldApp(appDir);
  return [...fresh.filter((f) => !isFresh(appDir, f)).map(({ out }) => out), ...unlisted(appDir, fresh)];
}

// Brings the app's old/ folder up to date, as writeApp does built/ (run it after writeApp).
export function writeOld(appDir) {
  const fresh = oldApp(appDir);
  const todo = fresh.filter((f) => !isFresh(appDir, f));
  mkdirSync(join(appDir, 'old'), { recursive: true });
  for (const f of unlisted(appDir, fresh)) rmSync(join(appDir, f));
  for (const { out, text } of todo) writeFileSync(join(appDir, out), text);
  return fresh.map(({ out, text }) => ({ out, lines: text.split('\n').length - 1, changed: todo.some((t) => t.out === out) }));
}
