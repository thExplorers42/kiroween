#!/bin/sh
# After a spec task: typecheck and unit tests, short output for the agent.
cd "$(dirname "$0")/../../.." || exit 1
out=$(mktemp)
if ! npm run --silent typecheck >"$out" 2>&1; then
  echo "typecheck failed after this task:" >&2; head -n 40 "$out" >&2; rm -f "$out"; exit 1
fi
echo "typecheck: ok"
if ! npm test >"$out" 2>&1; then
  echo "npm test failed after this task:" >&2; grep -E 'not ok|✖|(ℹ|#) (pass|fail) |Error|expected|actual' "$out" | head -n 60 >&2; rm -f "$out"; exit 1
fi
grep -E '^(ℹ|#) (tests|pass|fail) ' "$out"
echo "Tick the task in tasks.md only if the requirements it lists are met."
rm -f "$out"
