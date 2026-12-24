// The Eye's shoots as Ref shows them (Starky, 23 Dec: "any work done on
// desktop easily syncs with phone"). The Eye keeps them on this device and
// brings in the other device's changes only while it's the one open, so Ref
// opened alone on the Mac didn't know a shoot was captured on the phone. Ref
// looks at The Eye's synced file too, and shows the newer of the two. It only
// looks: The Eye takes the changes in itself, and Ref never writes them.
const FILE = 'the-eye/the-eye.json';
const D = () => window.DFData;
const S = () => window.DFSyncParts;
const list = (v) => (Array.isArray(v) ? v : []).filter((s) => s && s.id);
// As they travel: without the pictures (the-eye/components/sync-shape.js).
const plain = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v, (k, x) => (k === 'photo' || k === 'projectPhoto' ? undefined : x))));

// here: this device's shoots; agreed: { id: shoot } as last synced here;
// there: the synced file's; same(a, b): equal data. A field not changed here
// since is the file's; one changed here stays. New ones there are added, and
// ones deleted there, unchanged here, are left out.
export function latestShoots(here, agreed, there, same) {
  const base = agreed || {};
  const theirs = new Map(list(there).map((s) => [s.id, s]));
  const out = [];
  for (const s of list(here)) {
    const b = base[s.id];
    const t = theirs.get(s.id);
    theirs.delete(s.id);
    if (!t) { if (!b || !same(plain(s), b)) out.push(s); continue; }
    const now = { ...s };
    for (const k of new Set([...Object.keys(s), ...Object.keys(t)])) {
      const mine = plain(s[k]);
      if (k === 'projectPhoto' || same(mine, t[k]) || (b && !same(mine, b[k]))) continue;
      if (t[k] === undefined) delete now[k];
      else now[k] = t[k];
    }
    out.push(now);
  }
  for (const t of theirs.values()) if (!base[t.id]) out.push(t); // one deleted here stays deleted
  return out;
}

let seen = null; // { text, shoots, agreed }: the file as last looked at

// { shoots, mode }: the shoots now, and how The Eye names them.
export function eyeShoots() {
  const st = D().eyeState() || {};
  const here = list(st.shoots);
  return { shoots: seen ? latestShoots(here, seen.agreed, seen.shoots, S().same) : here, mode: st.titleDisplayMode };
}

// A look at the file, on Ref's own sync turn (a file that hasn't changed
// costs nothing). True when it's not as it was at the last look.
export async function lookAtEye() {
  const cfg = await S().syncKey();
  if (!cfg || !D() || !D().inSuite()) return false;
  const { text } = await S().readFile(cfg, FILE);
  if (text == null || (seen && seen.text === text)) return false;
  const base = await S().getBase('the-eye');
  seen = { text, shoots: S().readText(text, 'the-eye').shoots, agreed: base && base.shoots };
  return true;
}
