#!/bin/sh
# Runs when the agent finishes a turn. File-save hooks only fire for the agent's write tools,
# so edits made through shell commands (sed, perl) skip them. This catches those.
cd "$(dirname "$0")/../../.." || exit 1
changed=$(find app components lib scripts -newer .kiro/hooks/.last-verify -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.css' \) 2>/dev/null)
[ -f .kiro/hooks/.last-verify ] || changed="first-run"
touch .kiro/hooks/.last-verify
[ -z "$changed" ] && { echo "stop-verify: no app files changed this turn"; exit 0; }
fail=0
sh .kiro/hooks/scripts/task-verify.sh || fail=1
node .kiro/hooks/scripts/ui-check.mjs >/dev/null 2>/tmp/doppel-ui-check.$$ || { cat /tmp/doppel-ui-check.$$ >&2; fail=1; }
rm -f /tmp/doppel-ui-check.$$
for f in $changed; do
  case "$f" in
    app/api/*|lib/server/*) sh .kiro/hooks/scripts/privacy-grep.sh "$f" >/dev/null || fail=1 ;;
    app/*.tsx|components/*.tsx) sh .kiro/hooks/scripts/copy-lint.sh "$f" >/dev/null || fail=1 ;;
  esac
done
[ $fail -eq 0 ] && echo "stop-verify: typecheck, tests, ui-check, copy-lint and privacy-grep pass for this turn's changes"
exit $fail
