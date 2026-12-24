// The tags that came with Starky's references are tags like any other
// (Starky, 23 Dec: "they should blend with any that shared the name in the
// app already"). A tag of this device's own with the same name as one of
// those becomes that one, which every device has, and its photos go along
// (db.joinTags, from library.js's refresh). Only the words and the lists
// (unit tested: tests/unit/ref/same-tags.test.mjs).
import { isReference } from './sync-shape.js';

const key = (name) => String(name ?? '').trim().toLowerCase();

// The tag of that name, whatever its case, or null.
export function tagNamed(folders, name) {
  const k = key(name);
  return (k && (Array.isArray(folders) ? folders : []).find((f) => f && key(f.name) === k)) || null;
}

// Which tags become which: Map of an own tag's id -> the shared tag's.
export function sameTags(folders) {
  const list = (Array.isArray(folders) ? folders : []).filter(Boolean);
  const shared = list.filter(isReference);
  const out = new Map();
  for (const f of list) {
    const to = isReference(f) ? null : tagNamed(shared, f.name);
    if (to) out.set(f.id, to.id);
  }
  return out;
}

// A photo's tags once those are joined, each once.
export const joinedIds = (ids, joins) => [...new Set((Array.isArray(ids) ? ids : []).map((id) => joins.get(id) ?? id))];
