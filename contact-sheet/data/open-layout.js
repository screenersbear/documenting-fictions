// The layout open on screen, for sync (data/sync.js): the editor says it's
// there, and sync tells it to let go when a newer copy came from another
// device, so closing it doesn't save the old one over it (22 Dec).
let open = null;

// layout: { id, free(), letGo(), slide(), take() }: free() is false while it's
// bringing photos in, which would be lost; letGo() makes the editor save nothing
// more; slide() is the one it's showing; take(photo) puts a photo in its tray.
export function layoutOpened(layout) { open = layout; }
// Only the editor that's still the open one shuts it (the next may be up already).
export function layoutShut(layout) { if (open === layout) open = null; }
export const openLayout = () => open;

// Photos chosen in the New layout guide, for its layout to bring in as it
// opens; handed over once.
let toBring = null;
export function bringTo(id, files) { toBring = { id, files }; }
export function photosToBring(id) {
  const files = toBring && toBring.id === id ? toBring.files : [];
  toBring = null;
  return files;
}

// A layout drawn again after sync opens where it was; asked once.
let backTo = null;
export function comeBackTo(id, slide) { backTo = { id, slide }; }
export function slideToOpen(id) {
  const at = backTo && backTo.id === id ? backTo.slide : 0;
  backTo = null;
  return at;
}
