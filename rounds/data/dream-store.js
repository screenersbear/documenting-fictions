// The Dream list kept (data/dream.js): in Rounds' settings (so sync takes it
// to the other devices), with a copy in the browser's storage for Ref to
// read (localStorage 'df-dream'), written each time it changes and when
// Rounds opens.
import { getSetting, setSetting } from './db.js';
import { cleanList, forRef } from './dream.js';

export const DREAM_KEY = 'df-dream';

export const getDream = async () => cleanList(await getSetting('dream', []));

// The copy for Ref (private mode can refuse it: Ref then has no list).
export function mirrorDream(list) {
  try { localStorage.setItem(DREAM_KEY, JSON.stringify(forRef(list))); } catch (e) { /* storage refused */ }
}

export async function saveDream(list) {
  const clean = cleanList(list);
  await setSetting('dream', clean);
  mirrorDream(clean);
  return clean;
}

// Rounds opening (and sync bringing a change): the copy brought up to date.
export const refreshDreamCopy = () => getDream().then(mirrorDream).catch(() => {});
