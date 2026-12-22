#!/bin/bash
# Builds the Mac app: mac/build.sh "<where>/Documenting Fictions.app"
# It compiles the small Swift app (mac/*.swift), puts a copy of the notebooks' files inside it (everything the web
# page serves; not the tests, tools or notes), and makes its icon from icon-512.png. Needs Apple's Command Line Tools
# (xcode-select --install). Setup.command runs it; mac/check.sh runs it into a temp folder and checks the result.
set -e
OUT="${1:?use: mac/build.sh <path to Documenting Fictions.app>}"
cd "$(dirname "$0")/.."
REPO="$(pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

NEW="$WORK/Documenting Fictions.app"
mkdir -p "$NEW/Contents/MacOS" "$NEW/Contents/Resources/web"

# The app itself.
xcrun swiftc -O -swift-version 5 mac/main.swift mac/frame-rules.swift mac/frame-bar.swift mac/frame-edges.swift mac/frame-menu.swift mac/frame-window.swift mac/files.swift mac/page.swift mac/downloads.swift mac/menus.swift mac/link.swift mac/mother.swift mac/assist.swift mac/keep-sending.swift \
  mac/selftest.swift mac/selftest-frame.swift mac/selftest-resize.swift mac/selftest-mother.swift -framework AppKit -framework WebKit -framework UniformTypeIdentifiers \
  -o "$NEW/Contents/MacOS/DocumentingFictions"

# Its card, with the suite's version (sw.js) and how many changes the repo has had.
VERSION="$(sed -n "s/^const CACHE_NAME = 'df-suite-v\([0-9]*\)'.*/\1/p" sw.js)"
BUILD="$(git rev-list --count HEAD 2>/dev/null || echo 1)"
sed -e "s/VERSION/1.${VERSION:-0}/" -e "s/BUILD/$BUILD/" mac/Info.plist > "$NEW/Contents/Info.plist"
git rev-parse --short HEAD > "$NEW/Contents/Resources/commit.txt" 2>/dev/null || echo unknown > "$NEW/Contents/Resources/commit.txt"

# The notebooks' files, as the web page has them.
rsync -a --exclude-from=mac/not-in-app.txt "$REPO/" "$NEW/Contents/Resources/web/"

# The bar's type (mac/frame-bar.swift): Figtree, as in the notebooks, with its licence.
cp mac/Figtree.ttf mac/Figtree-OFL.txt "$NEW/Contents/Resources/"

# The icon.
xcrun swift mac/make-icon.swift icon-512.png "$WORK/DocumentingFictions.iconset" >/dev/null
iconutil -c icns "$WORK/DocumentingFictions.iconset" -o "$NEW/Contents/Resources/DocumentingFictions.icns"

# Signed for this Mac only (no Apple account needed), so macOS lets it open and keeps its saved data under one name.
codesign --force --deep --sign - "$NEW" >/dev/null 2>&1

# Swapped in whole, so a half-built app never replaces a working one.
mkdir -p "$(dirname "$OUT")"
rm -rf "$OUT.old"
[ -d "$OUT" ] && mv "$OUT" "$OUT.old"
mv "$NEW" "$OUT"
rm -rf "$OUT.old"
echo "Built $OUT"
