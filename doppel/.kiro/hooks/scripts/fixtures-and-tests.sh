#!/bin/sh
# Regenerate the Mara style fixture and run the unit tests.
# Exit 0: stdout goes to the agent as context. Exit 1: stderr goes to the agent as a hook error.
cd "$(dirname "$0")/../../.." || exit 1
out=$(mktemp)
if npm run 2>/dev/null | grep -q '^  fixtures$'; then
  if ! npm run --silent fixtures >"$out" 2>&1; then
    echo "npm run fixtures failed:" >&2; tail -n 40 "$out" >&2; rm -f "$out"; exit 1
  fi
  echo "fixtures: regenerated lib/__fixtures__/mara-profile.json"
  if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    git --no-pager diff --stat -- lib/__fixtures__/ 2>/dev/null
    git --no-pager diff -U0 -- lib/__fixtures__/mara-profile.json 2>/dev/null | grep '^[-+] ' | head -n 30
  fi
else
  echo "fixtures: no 'fixtures' npm script yet, skipped (see organ-tongue-style-profile task 3.1)"
fi
if ! npm test >"$out" 2>&1; then
  echo "npm test failed:" >&2; grep -E 'not ok|✖|(ℹ|#) (pass|fail) |Error|expected|actual' "$out" | head -n 60 >&2; rm -f "$out"; exit 1
fi
grep -E '^(ℹ|#) (tests|pass|fail) ' "$out"
rm -f "$out"
