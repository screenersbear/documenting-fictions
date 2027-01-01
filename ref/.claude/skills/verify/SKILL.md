---
name: verify
description: Check a change to Ref by running it and trying to break it. Use before calling any change to what Ref does ready, but not for docs or tests alone.
---

Run everything from the top of the repo.

1. Start it: `node tests/serve.mjs . 4599`, then open `http://127.0.0.1:4599/ref/`. It is up when Mood boards shows. A new
   browser profile starts empty: never use one that holds his real photos. After changing any file, `node tools/join.mjs` first.
2. Fill it with made-up things. `openBoard` in `tests/e2e/ref-big-tray.spec.mjs` puts 700 photos, a tag and a two-page board
   in the browser's database; raise `MANY` to 5,600 for a library the size of his. For pictures you can see, add photos with
   Tags > Add instead (`tests/e2e/ref-board-edit.spec.mjs` shows how).
3. Do what Starky would do with the change, on a phone (390 x 844) and a computer (1280 x 800): open a board, swipe its
   pages, tap a spot and a photo in the tray, hold and drag, Full screen, Export. Look at a picture of each screen you changed.
4. Try to break it:
   - a library of 5,600 photos (his references), with the processor slowed 4 times (`Emulation.setCPUThrottlingRate`):
     a page turn stays under 100 ms from letting go
   - swipe back and forth quickly, and past the first and last page
   - scroll the tray to its end, then turn the page, add a photo, undo it, and switch tags
   - an empty library, a board with one page, a page with no photos, an imported board (its tray starts on PAGES)
   - `<b>x</b>`, accents and emoji as a board's or tag's name
   - leave the board right after a change and open it again: the change is there
5. Stop only the copy you started.
6. Say what you ran and what it showed, with the picture, and which faults were there before.

In the cloud, icon requests cut off by a page change (`icon-192.png ... ERR_ABORTED`) fail a few browser tests on `main` too.

Only on his computers: the Mac app (`~/Applications/Documenting Fictions.app`, installed by `Setup.command`).
