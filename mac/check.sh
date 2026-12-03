#!/bin/bash
# Checks the Mac app on this Mac: builds it into a temp folder and runs its self-test (mac/selftest.swift), which
# opens the shelf and every notebook off screen with a throwaway store. Prints the result; pictures of each page and
# results.json stay in reports/mac/. Needs a Mac, so GitHub's Linux checks don't run it: run it before merging a
# change to mac/ (npm run test:mac).
set -e
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mac/build.sh "$TMP/Documenting Fictions.app" >/dev/null
rm -rf reports/mac && mkdir -p reports/mac
DF_SELFTEST="$(pwd)/reports/mac" "$TMP/Documenting Fictions.app/Contents/MacOS/DocumentingFictions"
