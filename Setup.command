#!/bin/bash
# Documenting Fictions on the Mac (SYNC.md). Double-click this file once; App Hub can run it again after each merged
# change, and running it again only changes what changed. It does two things:
#   1. Keeps a copy of his private sync repository on this Mac, in ~/Library/Application Support/starky-sync, pulled
#      every minute by a small background job, so Mother (who never touches the internet) can read The Eye's
#      reflections into her debriefs. The copy is only ever read: nothing is written or pushed from here.
#   2. Opens Documenting Fictions in Chrome, to install it as a Mac app (the same app as on the phone).
set -e
SYNC_REPO="screenersbear/rounds-data" # the one private repository for all his syncing (Starky, 2026-12-02)
APP_URL="https://screenersbear.github.io/documenting-fictions/"
COPY="$HOME/Library/Application Support/starky-sync"
LABEL="com.starky.starky-sync"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH" # gh can live in ~/.local/bin (his Mac)
say() { printf "\n\033[1m%s\033[0m\n" "$1"; }

say "[1 of 3] Checking the tools"
command -v git >/dev/null || { echo "git is missing. Run: xcode-select --install"; exit 1; }
# git signs in to GitHub through gh, so the private repository needs no password here.
if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then gh auth setup-git >/dev/null 2>&1 || true
else echo "Sign in to GitHub first: brew install gh, then gh auth login. Nothing was changed."; exit 1; fi

say "[2 of 3] The copy of your sync repository ($COPY)"
if [ -d "$COPY/.git" ]; then
  git -C "$COPY" fetch -q origin && git -C "$COPY" reset -q --hard origin/HEAD && echo "Up to date."
else
  mkdir -p "$(dirname "$COPY")"
  git clone -q "https://github.com/$SYNC_REPO.git" "$COPY" && echo "Copied."
fi
mkdir -p "$HOME/Library/LaunchAgents" "$COPY/../starky-sync-logs"
GIT="$(command -v git)"
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string><string>-c</string>
    <string>cd "\$HOME/Library/Application Support/starky-sync" &amp;&amp; "$GIT" fetch -q origin &amp;&amp; "$GIT" reset -q --hard origin/HEAD</string>
  </array>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string></dict>
  <key>StartInterval</key><integer>60</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardErrorPath</key><string>$HOME/Library/Application Support/starky-sync-logs/pull.log</string>
</dict>
</plist>
PLIST
launchctl bootout "gui/$(id -u)/$LABEL" >/dev/null 2>&1 || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Pulled every minute from now on, at login too."

say "[3 of 3] The app"
if [ -d "/Applications/Google Chrome.app" ]; then
  open -a "Google Chrome" "$APP_URL"
  echo "In Chrome: the install button at the right of the address bar (or ⋮ > Cast, save and share > Install page as app)."
else
  open "$APP_URL"
  echo "In Safari: File > Add to Dock."
fi
echo "Then, once, in Rounds > Options > Sync: the repository $SYNC_REPO and your key. The Eye syncs with it too."
