// Joins each app's small files into the few files its page loads (its built/
// folder), as its files.txt lists them. Run it after changing, adding or
// removing any file listed in a files.txt:
//   node tools/join.mjs            every app
//   node tools/join.mjs the-eye    one app (. is the shelf)
// The push check fails while a built/ folder is out of date. Each app's old/
// folder (the copy for Safari 12, tools/old-copy.mjs) is written from built/
// straight after.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findApps, writeApp } from './join-files.mjs';
import { writeOld } from './old-copy.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apps = process.argv.length > 2 ? process.argv.slice(2) : findApps(root);
for (const app of apps) {
  const name = app === '.' ? 'shelf' : app;
  for (const { out, lines, changed } of await writeApp(join(root, app))) console.log(`${name}: ${out} (${lines} lines${changed ? ', joined again' : ', up to date'})`);
  for (const { out, changed } of writeOld(join(root, app))) if (changed) console.log(`${name}: ${out} (written again for Safari 12)`);
}
