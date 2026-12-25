# How the notebooks stay the same on the phone and the Mac

Starky's pick (2026-12-02): **one private repository for all his syncing.** It is the one Rounds already used,
`screenersbear/rounds-data` (the name can change in GitHub's settings any time; the keys keep working). Each app keeps
its own file or folder in it:

| Path in the repository | Whose | Written by |
|---|---|---|
| `rounds.json`, `inbox.json` | Rounds | `rounds/data/sync.js` (as before) |
| `the-eye/the-eye.json` | The Eye | `the-eye/data/sync.js` over `shared/data/sync-*.js` |
| `the-eye/photos.json`, `the-eye/photos/<name>.jpg` | The Eye's photos: covers, talent, mood boards, finals, Reflections pictures (Starky, 2026-12-04) | `the-eye/data/photo-sync.js` |
| `the-eye/inbox.json`, `the-eye/inbox/<file>` | Notes from Claude for The Eye's shoots (below); Claude writes, The Eye takes handled ones off | `the-eye/data/claude-inbox-sync.js` |
| `ref/ref.json`, `ref/photos/<id>.jpg` | Ref: the mood boards and the photos on them | `ref/data/sync.js` |
| `ref/library.json`, and the tag `ref-library-1` (`packs/NNNN.bin`) | Ref: the references brought in from Starky's reference folder, whole: photos, tags and favorites in the file, pictures in the packs (Starky, 2026-12-23) | `ref/data/reference-shape.js`, `reference-packs.js`, `reference-fetch.js` |
| `layouts/layouts.json`, `layouts/photos/<id>.jpg` | Layouts: the drafts and the photos placed in them | `contact-sheet/data/sync.js` |
| `links/boards.json`, `links/photos/<name>.jpg` | Which Ref board is on which shoot in The Eye, and its pages as pictures (Starky, 2026-12-23) | `shared/data/sync-links.js`, run by Ref and The Eye |
| (later) `stkrs/scraps/` | STKRS | moved from `bandwagon-scraps` once the rest is proven |

## The shared sync (`shared/data/sync-*.js`, `window.DFSync`)

1. `sync-merge.js` puts two copies together, record by record against the copy both sides last agreed on. A change on
   one side is taken; changes on both in different fields are both kept; the same field changed on both keeps
   the most recent change (see below; a device joining for the first time takes the synced copy's instead). Nothing changed on one side and
   gone on the other goes; changed on one side and gone on the other stays.
2. `sync-github.js` reads and writes one file through GitHub's contents API. A look at a file that hasn't changed is
   answered "not modified", which costs nothing against GitHub's limits.
3. `sync-key.js` keeps the key, the agreed copy and how the last sync went in the device's own `df-sync` database,
   never in a backup. Until a key is given there, Rounds' key is used, so a phone that syncs Rounds syncs The Eye too.
4. `sync-run.js`: one sync (read, put together, take in, write back on the version read, up to 4 tries), run when the
   notebook opens, 1.5 s after a save, every 5 s while it's in front, coming back to the front, when the connection
   returns, and straight away again while pictures are still moving. A look at a file that hasn't changed is answered
   "not modified" and costs nothing against GitHub's limits, so looking every 5 s is free.
5. `sync-photos.js`: pictures, each as its own file, sent once and fetched once (Ref, Layouts and The Eye). Up to 30
   sent a turn, one after another (GitHub turns down two writes to the repository at the same moment), and up to 40
   fetched a turn, four at a time; while more are left the next turn starts at once. A photo is never changed after
   it's added, so it's never sent twice. A picture whose details came before the picture itself (a layout's words
   arrive first, and its pictures follow one by one) is looked for again 10 s later, then 20 s, 40 s and so on, at most
   5 minutes apart, until it's there (Starky, 2026-12-12: it used to wait 10 minutes, so a phone open while the Mac was
   still sending showed empty boxes). If the words can't be written in a turn (two devices writing at once), the
   pictures still move that turn.
6. `sync-merge.js`: the same records in another order are not a change, so two devices open together don't keep
   writing the file back and forth over the order alone (2026-12-12).
7. Layouts shows on each layout's row how many of its photos are still moving: "8 photos on their way" (in its boxes,
   not on this device yet) or "3 still sending" (here, not in the repository yet). It's gone once they've all moved.

### Always loading, and the most recent change wins (Starky, 2026-12-22)

Starky: "just load whenever either one is open? changes overriden by the most recent ones if they overlap?"

- **Nothing has to be closed first.** Every turn runs whatever is open on screen, and what's changed here always goes
  out. Only taking something in can wait: for a popup or sheet, a box being typed in, or a hand on the very page it would
  change (`quietFor` in `sync-run.js`). The Eye's open shoot is filled in again in its place
  (`the-eye/pages/shoot/shoot-refresh.js`), its photos too; an open layout or board is drawn again on the slide or page it
  was on. Before, The Eye's photos waited for the shoot's page to close, and Ref and Layouts stopped altogether.
- **The most recent change wins** when two devices changed the same field. `sync-times.js` dates each change when it's made,
  connection or not, and the synced file carries the times as `edited`. A file without them (an older copy of the app, or
  one put in by hand) counts as changed at its `savedAt`. Changing something and deleting it on the other device keeps
  the change; in Rounds, whichever was last. Rounds no longer asks ("Changed on two devices" is gone).
- **Rows of photos are put together photo by photo** (finals, mood boards, Reflections pictures): added on two devices at
  once, both batches stay. A cover or a talent's photo is one photo, so the newest takes its place.
- **An open page never saves an old copy over a newer one**: something saved while GitHub was answering is put together
  again, not written over, and Ref's board is only saved on leaving when it was changed.
- Each notebook loads its own things while it's the one open; the shelf itself doesn't sync.

### Boards on shoots (Starky, 2026-12-23)

Until 23 Dec the boards and the shoots synced, but not which board was on which shoot: on the Mac a captured shoot's
board said "Start a shoot for them" instead of moving to Past shoots, and a shoot's page didn't show a board sent on the
phone. Now those links travel too (`sync-links.js`): one record a board and shoot, named for the two, so both devices
putting the same board on the same shoot is still one. A link still waiting for The Eye to make its shoot stays on its
device until it's made. Its pages travel as pictures named by what's in them, so a page that didn't change isn't sent again.
Ref also looks at The Eye's synced file (`ref/data/eye-shoots.js`), so a shoot captured on the phone counts in Ref on
the Mac before The Eye is opened there. It only looks; The Eye takes its own changes in.

### A restore, a new repository, or a notebook that can't be read (2026-12-24)

The agreed copy is how sync knows a deletion from something it never had. When this device's data was replaced from
outside, that copy no longer says anything true, and an older backup used to read as "everything newer was deleted",
on every device. So each of these lets go of it, and the notebook joins again as a new device does: both sides are put
together, nothing is deleted, and where both have something the synced copy stays.

- **A backup restored** (zip or .json, one notebook or all): `sync-afresh.js`, called by every restore. It also leaves a
  mark, so a turn that was already out when the restore happened writes and keeps nothing. With sync on, a restore
  brings back what's missing; it doesn't take the other devices back in time. The Eye's photos go out again whole,
  and a set of photos (a mood board, the finals) that's on both sides is put together, not swapped. With only The Eye
  put back, `df-links` gets back just the boards on its shoots; what's waiting for the other notebooks stays.
- **Another repository, or the notebook's file gone from it**: everything on this device goes up again, pictures too.
- **The Eye's saved notebook unreadable**: it opens empty and says so, the unread copy stays on the device
  (`dailies_state_v1_unread`), and the synced notebook comes back in its place.

Rounds' Turn off waits for a sync that's out, and a sync that ends after the settings changed leaves them alone.

### People from a shoot, on two devices (Starky, 2026-12-24)

Rounds brings people in from The Eye's shoots on each device, so what's been done with a shoot has to travel with the
person, not stay in a list on one device:

- **Follow up on the photos and A year since** come once for a shoot. The person says so (`came`, by kind and shoot), so
  one done on the phone doesn't come back from a Mac that hadn't seen the delivery yet. One done before 24 Dec is read
  from the log of moves.
- **Someone deleted from Rounds** isn't brought in again by another device: their deletion (`tombstones`) is looked at.
- **Someone added to a shoot after it came in** comes in too. Who was on each shoot is each device's own note (`eyeOn`).

- **A shoot canceled in Ref's Incoming** (24 Dec) takes the person's yes back in Rounds the next time Rounds opens on that device,
  and one brought back gives it back (`shoot-off` and `shoot-on` in `shared/data/asks.js`); the person then syncs as always. The
  yes waiting in Incoming, and whether it's postponed, stays on its device, as those links always have.
  Said on a mood board instead (25 Dec), it's kept on the board and syncs with it.

### Ideas in Ref are Idea shoots in The Eye (Starky, 2026-12-23)

Each idea in Ref becomes one shoot with the Idea status the next time The Eye opens, after its first sync turn there (so a
shoot another device already filled in is never written over). Its id is `idea-<idea id>` and it carries `refIdeaId`, so
two devices make one shoot between them; the setting `ideaShoots` lists the ideas that have had theirs, so a deleted shoot
stays deleted. After that each is edited on its own. The other way happened once: Idea shoots made before 24 December came
into Ref as `shoot-<shoot id>`, with `shootId` naming the shoot, which stayed in The Eye.

### How fast, and GitHub's limits (Starky, 2026-12-10: "I want to speed up everything")

| | Before | Now |
|---|---|---|
| After a save | 4 s | 1.5 s |
| Looking for the other device's changes, notebook in front | every 15 s (Rounds: 2 minutes) | every 5 s (Rounds: 10 s) |
| Pictures sent | 6 every 15 s (24 a minute) | up to 60 a minute, about one a second |
| Pictures fetched | 6 every 15 s (24 a minute) | 40 a turn, four at a time, turn after turn |

GitHub allows a key 5,000 calls an hour, and at most 80 writes a minute and 500 an hour. Looks at an unchanged file are
free (Rounds' `data/github.js` now asks that way too). Pictures written are kept to 60 a minute and 400 an hour, which
leaves room for the notebooks' own files. When GitHub asks to slow down anyway, pictures wait the time it gives
(`askedWait` in `sync-github.js`) and the words carry on. So a big batch (say 500 photos added on the Mac) takes
about 9 minutes to send, and each other device fetches it in a few minutes once it's sent. The device the photos were
added on has to stay on while they go (the pictures live only there until they're sent; Layouts' "still
sending" count on that device shows when it's done); the others can be off and catch up whenever they open.
On the Mac the window can be closed (or the app quit) while photos are still going: the app stays, its Dock icon
shows how many are left, and it quits once they've all gone (`mac/keep-sending.swift`, asking the page with
`window.DFSync.sendLeft`; Starky, 2026-12-14). Clicking the Dock icon brings the window back; quitting from the Dock
while it sends quits at once, and the rest go next time. It gives up after 3 hours; logging out never waits.

## Personal sync (Starky's own, 2026-12-10)

This sync is for Starky's own devices. It only runs with his key and his private repository (`rounds-data`), given
once in Rounds > Options > Sync; without a key every notebook works on its own device and makes no call at all. When
the notebooks go out to other people, a public build leaves sync out by leaving out these files, and nothing else
changes:

- `shared/data/sync-*.js` (and each notebook's copy in `data/shared/`), which set up `window.DFSync`;
- each notebook's sync hook: `the-eye/data/sync.js` and `photo-sync.js`, `ref/data/sync.js`,
  `contact-sheet/data/sync.js`, and Rounds' `data/sync.js`, `auto-sync.js` and `github.js`.

The Eye, Ref and Layouts start sync only when `window.DFSync` is there (`if (!window.DFSync ...) return`), so
without those files they just don't sync. Rounds' sync does nothing without a key (its `syncNow` answers "off"), and
a public build drops the `startAutoSync` line in `rounds/app.js` along with its files. Leaving sync out is a change
to make when the public build is made, not now.

**The references are the one exception (Starky, 2026-12-23).** Photos marked `from: 'references'` sync whole, on a board or
not: "add it to the ref app here and have that sync to my phone as everything else does". Their pictures (960 px) come many to
a pack, three packs a turn, from a tag instead of `main`, so the Mac's copy of the repository doesn't download them; they're
kept in a database of their own (`ref-references`), out of the backup files, since they can always be fetched again. More
references go in a new tag (`ref-library-2`), named in each photo's `pack`. A device's own tag
with the same name as one of theirs joins it (`ref/data/same-tags.js`); its own photos in it still stay on that device.
Everything below is about every other photo.

Starky's pick for Ref and Layouts (2026-12-03): **the boards and drafts with the photos in them, never the library.**
A Ref photo travels only while it's on a board, without its folders or favorite; sync never takes a photo out of a
library. A Layouts photo travels only while it's in a frame, at its editing size (1600 px), and the rest of each tray
stays on its device; full-size exports are best made where the photos were added. Videos don't travel.

A notebook hands over `{ app, file, stores, read(), apply(data), fresh() }`. The Eye's are in
`the-eye/components/sync-shape.js` (its shoots, projects, Reflections entries, frameworks and single settings) and `the-eye/data/sync.js` (takes changes in the way a pull to refresh does, once no popup is open and no box outside the shoot's page has the
cursor; a change to the shoot whose page is open waits until nothing on it is unsaved, then the page shows it). Its photos go after the words in a file of their own, so an older copy of The Eye can't write
over them: `the-eye/components/sync-images.js` turns each row of photos into small items named by what's in each
picture, and `the-eye/data/photo-sync.js` writes a row from another device once all its pictures have come.

## Mother

Mother (shakusky's mother brain, her own repo) never touches the internet. `Setup.command` (double-click once on the
Mac) keeps a read-only copy of the repository in `~/Library/Application Support/starky-sync`, pulled every minute by a
small background job (`com.starky.starky-sync`). Mother reads `the-eye/the-eye.json` there every hour and adds each
shoot's reflection to her debriefs (her `engine/learn-eye-reflections.mjs`).

## The Mac app

`~/Applications/Documenting Fictions.app` (Starky, 2026-12-03: "I want it to be a standalone app"): the phone's
notebooks in a Mac window of their own, no Chrome. It's a small Swift app (`mac/`) that keeps a copy of the web files
inside it and shows them at `df://app/` on WebKit, the engine Safari uses on the iPhone, so the notebooks look and work
as they do on the phone. What they save stays in the app's own WebKit store (under its id,
`com.starky.documenting-fictions`). Links to the web open in the browser, downloads land in Downloads, and the share
sheet, file pickers and dialogs are the Mac's. `Setup.command` builds it (`mac/build.sh`) and App Hub runs it again
after each merged change. Once, in Rounds > Options > Sync, give it the repository and the key; The Eye uses the same
key. `npm run test:mac` builds it into a temp folder and runs its self-test (every notebook opens with no script
error or missing file); it needs a Mac, so GitHub doesn't run it.

## Notes from Claude for The Eye (2026-12-13, Moebius's ask)

The same arrangement Rounds has with `inbox.json`, for The Eye, in the same repository (one sync repo, Starky's pick of
2026-12-02). It's off until Starky turns on **Options > Notes from Claude**; off, The Eye never reads it, and The Eye works
fully without it. Claude never touches `the-eye/the-eye.json`.

`the-eye/inbox.json` is a JSON list. Each entry: `id` (unique), `added`, `from` (who wrote it, shown on the line), `shoot`
(`{ "id": "<shoot id from the-eye/the-eye.json>" }`, or `{ "title": "<title or a talent's name>", "date": "YYYY-MM-DD" }`,
which must fit exactly one shoot), `type`, and by type:

| type | fields | what it does once added |
|---|---|---|
| `shots` | `shots: ["Wide by the window", "* Must-have"]` | onto the end of the shot list; a leading `*` makes it a must-have |
| `notes` | `text` | added under the shooting notes |
| `talent` | `name`, `instagram` (optional, with or without @, or a profile link) | a new talent, or the Instagram added to someone already on the shoot |
| `board` | `files: ["the-eye/inbox/board.pdf"]` and/or `link: "https://..."` | the files (JPEG, PNG or PDF, put in the repository first) onto the mood board, each PDF page a photo; the link into References |
| `deadline` | `date: "YYYY-MM-DD"` | the shoot's deadline |

At each sync The Eye reads the file; the Today card says "Claude left N notes for your shoots." with REVIEW: a ticked line
each, under the shoot's name and day. ADD THE TICKED adds the ticked ones; the unticked are skipped. Both come off the
file at the next sync. An entry The Eye can't do (unknown type, missing fields, a date that isn't a real day) comes off
unseen. One whose shoot isn't on this device yet waits for it. Board files can be deleted from `the-eye/inbox/` once
the entry is gone from the file.

