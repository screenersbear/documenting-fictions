// Layouts' records as they travel between devices (data/sync.js). Starky's
// choice (2026-12-03): the drafts, with the photos placed in them; not the
// rest of each draft's tray. So a photo travels only while it's in a frame,
// as its details (its picture travels on its own, shared sync-photos.js), and
// a draft travels without its tray and its small picture, which each device
// keeps. A draft gone on the other side goes here with its photos, as it does
// when it's deleted here. Plain functions, unit tested.

export const SYNC_STORES = ['projects', 'photos'];

// Pictures and files in a record (a Blob, an ArrayBuffer, typed bytes): never in the synced copy.
export const isBinary = (v) => !!v && typeof v === 'object' && (v instanceof ArrayBuffer || ArrayBuffer.isView(v) || typeof v.arrayBuffer === 'function');

// The ids of the photos in a draft's frames.
export function placedIds(project) {
  const ids = [];
  for (const f of Array.isArray(project && project.frames) ? project.frames : []) {
    if (f && f.photoId != null && !ids.includes(String(f.photoId))) ids.push(String(f.photoId));
  }
  return ids;
}

// The placed ones that are videos. A video stays on the device it was added
// on, so its still never travels either: it's named in the draft (stays), so
// the other devices don't wait for it or fetch it over and over (24 Dec).
// photos: this device's photo records.
export function stayingIds(project, photos) {
  const videos = new Set((Array.isArray(photos) ? photos : []).filter((ph) => ph && ph.kind === 'video').map((ph) => String(ph.id)));
  const said = Array.isArray(project && project.stays) ? project.stays.map(String) : [];
  return placedIds(project).filter((id) => videos.has(id) || said.includes(id));
}
// The placed ones whose picture travels.
export function travellingIds(project, photos) {
  const stay = stayingIds(project, photos);
  return placedIds(project).filter((id) => !stay.includes(id));
}

// Every key but these and the pictures.
function without(rec, keys) {
  const out = {};
  for (const k of Object.keys(rec)) if (!keys.includes(k) && !isBinary(rec[k])) out[k] = rec[k];
  return out;
}
const DRAFT_OWN = ['photoIds', 'thumb'];
const PHOTO_OWN = ['width', 'height', 'previewW', 'previewH', 'type'];

export const draftToSynced = (p) => without(p, DRAFT_OWN);
export const photoToSynced = (ph) => without(ph, PHOTO_OWN);

// A draft back as Layouts keeps it: this device's tray and small picture,
// with any photo now placed in it added to the tray.
export function draftFromSynced(p, had) {
  const tray = had && Array.isArray(had.photoIds) ? had.photoIds.slice() : [];
  for (const id of placedIds(p)) if (!tray.map(String).includes(id)) tray.push(id);
  const out = { ...p, photoIds: tray, thumb: had && had.thumb ? had.thumb : null };
  for (const k of Object.keys(had || {})) if (isBinary(had[k]) && !(k in out)) out[k] = had[k];
  return out;
}
// A photo back: this device's own pictures and sizes if it has it (a new one
// gets its pictures when they arrive).
export const photoFromSynced = (ph, had) => (had ? { ...had, ...ph } : { ...ph });

// What travels from here: the drafts, and the photos placed in them.
export function syncLists(lists) {
  const projects = Array.isArray(lists.projects) ? lists.projects : [];
  const placed = new Set(projects.flatMap(placedIds));
  const photos = (Array.isArray(lists.photos) ? lists.photos : []).filter((ph) => placed.has(String(ph.id)) && ph.kind !== 'video');
  const draft = (p) => {
    const { stays, ...rest } = draftToSynced(p);
    const ids = stayingIds(p, lists.photos);
    return ids.length ? { ...rest, stays: ids } : rest;
  };
  return { projects: projects.map(draft), photos: photos.map(photoToSynced) };
}

// True while Layouts has no drafts yet: a new device joining takes the synced copy as it is.
export const syncFresh = (lists) => !(lists.projects || []).length;

// What to write so this device holds `data`: { put: { projects, photos },
// gone: { projects: [ids], photos: [ids] } }. A photo goes only with its
// draft. lists: what's here now. same(a, b): equal data.
export function syncChanges(lists, data, same) {
  const draftsHere = new Map((lists.projects || []).map((p) => [String(p.id), p]));
  const photosHere = new Map((lists.photos || []).map((ph) => [String(ph.id), ph]));
  const drafts = Array.isArray(data.projects) ? data.projects : [];
  const keep = new Set(drafts.map((p) => String(p.id)));
  const goneDrafts = [...draftsHere.keys()].filter((id) => !keep.has(id));
  const goneSet = new Set(goneDrafts);
  return {
    put: {
      projects: drafts.filter((p) => { const had = draftsHere.get(String(p.id)); return !had || !same(draftToSynced(had), p); })
        .map((p) => draftFromSynced(p, draftsHere.get(String(p.id)))),
      photos: (Array.isArray(data.photos) ? data.photos : []).filter((ph) => { const had = photosHere.get(String(ph.id)); return !had || !same(photoToSynced(had), ph); })
        .map((ph) => photoFromSynced(ph, photosHere.get(String(ph.id)))),
    },
    gone: { projects: goneDrafts, photos: [...photosHere.values()].filter((ph) => goneSet.has(String(ph.projectId))).map((ph) => String(ph.id)) },
  };
}

// True when there's nothing to write.
export const nothingToWrite = (c) => SYNC_STORES.every((s) => !c.put[s].length && !c.gone[s].length);

// True while what comes in should wait: a sheet is open, or a box has the
// cursor. (What's changed here goes out all the same.)
export function syncBusy(doc) {
  if (doc.querySelector('.sheet-overlay')) return true;
  const el = doc.activeElement;
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable === true);
}

// Whether what's coming in is for the layout with this id: its draft changed
// or went, or details of a photo of its.
export function touchesLayout(changes, id) {
  const is = (x) => String(x) === String(id);
  return changes.put.projects.some((p) => is(p.id)) || changes.gone.projects.some(is) || changes.put.photos.some((ph) => is(ph.projectId));
}

// A photo placed on another device can reach this one before its picture does
// (pictures come six at a time). The editor shows that frame empty until the
// picture is here, but it must never save it empty, or the empty frame goes
// back to every device and the photo is lost there too (Starky, 2026-12-10).
// holdMissing takes those photos out of the frames (for drawing) and notes each
// on its own frame (coming), so it goes wherever the frame goes: a new grid, an
// Undo, a swap (24 Dec: a list beside the frames lost them on every device).
// How many. has(id): this device has that photo.
export function holdMissing(frames, has) {
  let held = 0;
  for (const f of Array.isArray(frames) ? frames : []) {
    if (f && f.photoId != null && !has(f.photoId)) {
      f.coming = f.photoId;
      held += 1;
      f.photoId = null;
    }
  }
  return held;
}

// The draft as it's saved: a frame still waiting for its photo gets it back.
// One that was given another photo here lets go of it.
export function withHeld(project) {
  const frames = Array.isArray(project && project.frames) ? project.frames : [];
  return { ...project, frames: frames.map((f) => {
    if (!f || f.coming == null) return f;
    const { coming, ...rest } = f;
    return f.photoId != null ? rest : { ...rest, photoId: coming };
  }) };
}
// Whether a frame has nothing in it and nothing on its way.
export const isEmpty = (f) => !f.photoId && f.coming == null;

// How many of each layout's photos are still moving (Starky, 12 Dec), by
// layout id, leaving out layouts with none: coming, placed in a box but not
// on this device yet; sending, here but not in the sync repository yet.
export function movingCounts(projects, hereIds, sentIds, photos = []) {
  const here = new Set((hereIds || []).map(String));
  const sent = new Set((sentIds || []).map(String));
  const out = {};
  for (const p of projects || []) {
    if (!p) continue;
    const ids = travellingIds(p, photos);
    const coming = ids.filter((id) => !here.has(id)).length;
    const sending = ids.filter((id) => here.has(id) && !sent.has(id)).length;
    if (coming || sending) out[p.id] = { coming, sending };
  }
  return out;
}

// The words for a layout's row: "8 photos on their way", "3 still sending".
export function movingWords(c) {
  const coming = c && c.coming > 0 ? c.coming : 0;
  const sending = c && c.sending > 0 ? c.sending : 0;
  const parts = [];
  if (coming) parts.push(coming === 1 ? '1 photo on its way' : `${coming} photos on their way`);
  if (sending) parts.push(`${sending} ${coming ? '' : sending === 1 ? 'photo ' : 'photos '}still sending`);
  return parts.join(', ');
}
