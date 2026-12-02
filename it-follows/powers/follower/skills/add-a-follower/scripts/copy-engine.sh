#!/bin/sh
# Copy the follower engine into a target directory.
set -eu
DEST="${1:-src/lib/follower}"
REF="${FOLLOWER_REF:-main}"
BASE="https://raw.githubusercontent.com/thExplorers42/it-follows/$REF/src/lib"
mkdir -p "$DEST"
for f in follower.ts geo.ts types.ts; do
  curl -fsSL "$BASE/$f" -o "$DEST/$f"
  echo "copied $f"
done
echo "Engine copied to $DEST. stats.ts is needed only for REST_DAY_MS; inline it or copy stats.ts too."
