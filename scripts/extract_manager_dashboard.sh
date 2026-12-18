#!/usr/bin/env bash
set -euo pipefail

ARCHIVE="topcuz-pub-dashboard.zip"
DEST="manager-app"

if [[ ! -f "$ARCHIVE" ]]; then
  echo "Missing $ARCHIVE at repository root." >&2
  exit 1
fi

if [[ -d "$DEST" ]]; then
  echo "$DEST already exists; refusing to overwrite it." >&2
  exit 1
fi

mkdir -p "$DEST"
unzip -q "$ARCHIVE" "source/*" -d /tmp/topcuz-dashboard-source
cp -R /tmp/topcuz-dashboard-source/source/. "$DEST"/
rm -rf /tmp/topcuz-dashboard-source

test -s "$DEST/src/App.tsx"
test -s "$DEST/src/index.css"
test -s "$DEST/src/main.tsx"
echo "Extracted the supplied dashboard source into $DEST."
