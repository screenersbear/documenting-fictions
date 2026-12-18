# On a wide window: side by side, in columns (Starky's yes, 2026-12-18)

Starky, 18 Dec, on the wide layout of 4 Dec (DESIGN.md 9.11): "it just looks weird being a replica of the phone. I dont
want to add new buttons or anything, just lay it out in a way that makes sense on a widescreen as much as possible."
His yes to this drawing, same day: "this is good, send it to code and just make sure each part of the page still
corresponds to their own screens in the mobile version".

The drawing: `desktop-layout.html` (three windows, 1440 x 900 inside the Mac frame) and a PNG of each. Names other
than Noor are made up; photos are flat colour blocks.

## The rule that comes first: every part is still one phone screen

1. **Each pane on the wide window is one whole phone screen**, drawn by that screen's own code: the same parts, words
   and buttons, in the same order (read the left column top to bottom, then the right). Nothing moves from one phone
   screen onto another, nothing is merged into a new part, nothing is shown twice, and no new button is added.
2. **The app is always at exactly one phone screen.** With a shoot open beside the list, the app is on that shoot's
   page (the same address the phone uses, e.g. `?shoot=<id>`); the list beside it is only the screen you came from,
   kept in view. Make the window narrow (under 1100px, or the compact button) and you see that phone screen and
   nothing else, with its Back going where it goes on the phone. Widen it and both are back. No state is lost either way.
3. **Layout only.** CSS, plus the thin wiring that keeps the list in view while its page is open. Saved data, storage
   names, sync (SYNC.md), links between notebooks, hand-offs and the sample walk are untouched. A phone and the Mac
   on the same data must agree exactly as they do today.
4. A phone, the Mac app's small form, and an iPad under 700px are unchanged. Everything in DESIGN.md 9.11 that this
   note doesn't change stays (the rail, the band across the window, popups as cards, the Mac frame).

## Which phone screen each part is

| Wide window | Phone screen it is | What changes |
|---|---|---|
| The Eye, left column (400px, a `line` rule at its right) | Shoots: the section's list, as it is (count, NEW SHOOT, status groups, 104 x 130 rows, the row menu) | One column of rows instead of tiles, once a shoot is open. With no shoot open, Shoots stays tiles across the window as now. The open shoot's row is marked: white ground and a 4px ink bar at its left |
| The Eye, right pane | A shoot's page (the compact-band page) | Opens beside the list instead of over it. Its name and date on top, More at the top right. Two columns, 40px apart: left = status card, WHY, NEXT STEP, PASSED ON, REFLECTION, ON SET; right = FINAL IMAGES, THE IDEA, THE DETAILS, SHARE CALL SHEET. That is the phone's order split once, never reshuffled. COMPLETE (and whatever the phone's bottom bar holds for that status) stays fixed at the pane's foot, at one column's width, at the right |
| Rounds, left column (480px) | Today: its count, CONNECTION, the arc and the cards (DONE, LATER, WRITE TO) | The cards stack down the column at their phone width instead of being flipped one at a time; the card whose person is open has a 2px ink ring. With no person open, Today is as now |
| Rounds, right pane | A person's page | Opens beside Today (and beside People's tiles, the same way). Picture, name, line and Promise on top, More top right; then two columns: left = the next move and ADD A MOMENT, right = SO FAR |
| Ref, a board (whole window, no rail, as 9.11) | The board editor | The tray (PHOTOS, its tabs Pages, This board, All, Incoming, Favorites and the rest, its grid and its add) is a 372px column at the left instead of under the page. The page stands in the middle, as big as the height allows. The board's name, PAGE N OF M and ADD A PAGE sit above it at the left, and the five tools (LAYOUT, TEXT, UNDO, MORE, EXPORT) above it at the right instead of along the foot |
| Layouts, a layout open | The layout editor | The same move as Ref's board: what sits under the page on the phone stands at the left, the page in the middle, the tools above it. No drawing: follow Ref's |

Also the same idea, no drawing: The Eye's Archive and Reflections rows, and Rounds' People and Promises, open their
page beside the list. The Eye's Overview, Stats, the shelf, guides, popups and Options stay as 9.11 has them.

## What differs from the phone, and nothing else may

- **Back** is not shown in a pane that has its list beside it (the list is the way back). It shows again as soon as
  the window is narrow. In Ref's board (whole window) Back stays.
- **One line of words:** an empty box on a Ref board says "Click a photo at the left" on the wide window, where the
  phone says "Tap a photo below". Same for Layouts if its words point down.
- Hover and keyboard: rows and buttons show they can be pressed (the pointer, a `track` ground on a row); Escape
  shuts the open pane and returns to the list alone. No other shortcuts.

## Checks before it is called done

- For every pane, list its parts in order on the wide window and on a 390 x 844 phone, and compare: same parts, same
  words, same buttons, same order. Any difference not in "What differs" above is a bug.
- Open a shoot wide, press compact: the phone form shows that shoot's page; Back shows the Shoots list; press compact
  again: list and shoot side by side. Same for a person in Rounds.
- Change something wide (a status, a reflection, a moment); it shows on a phone on the same sync, and the other way.
- The sample walk's five stops still open at Noor's part of each notebook on a wide window.
- click-everything and the iPad test pass; add a wide-window browser test for the side-by-side panes.
- Then DESIGN.md 9.11 is rewritten to match.
