// People added to a shoot in The Eye after Rounds had brought in everyone on
// it (24 Dec): a talent remembered a day later still comes into Rounds.
// Rounds keeps who was on each shoot when it last looked (the setting
// 'eyeOn', this device's own), so only someone new to a shoot counts: not a
// name put right, nor someone deleted from Rounds since. Shoots and names in,
// people out (no page, no saved data).
import { AFTER_SHOOT, shootPeople } from './eye-people.js';
import { nameKey } from './match.js';
import { isDay } from './dates.js';

// Someone on a shoot: a talent by their place in The Eye, else by name.
export const onKey = (sp) => sp.photoKey || nameKey(sp.name);

// Who was on a shoot, from the names noted when it came in (its 'people'
// link): for shoots brought in before Rounds kept this. No note: everyone on
// it now counts as brought in, so old shoots don't all come back at once.
export function knownFrom(shoot, names) {
  const on = shootPeople(shoot);
  if (!Array.isArray(names)) return on.map(onKey);
  const noted = new Set(names.map(nameKey));
  const still = on.filter((sp) => noted.has(nameKey(sp.name)));
  const now = new Set(still.map((sp) => nameKey(sp.name)));
  return [...still.map(onKey), ...[...noted].filter((k) => !now.has(k))];
}

// known: { shootId: [keys] }, as kept. Gives { late: { shootId: [people] },
// known (brought up to date) }. A shoot with no more people on it than before
// has had a name changed, not someone added.
export function latePeople(shoots, seen, known) {
  const before = known || {};
  const now = { ...before };
  const late = {};
  for (const s of (shoots || []).filter((x) => x && x.id && AFTER_SHOOT.includes(x.status) && isDay(x.date))) {
    const on = shootPeople(s);
    const had = before[s.id];
    if (had && seen.includes(s.id) && on.length > had.length) {
      const added = on.filter((sp) => !had.includes(onKey(sp)));
      if (added.length) late[s.id] = added;
    }
    now[s.id] = on.map(onKey);
  }
  return { late, known: now };
}
