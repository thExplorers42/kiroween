#!/bin/bash
# Launch (and auto-resume) a headless Claude Code session on a render brief. Usage: ./run_cc.sh BRIEF.md DONE_MARKER [REPORT.md]
# Each round of feedback goes in a new ADDENDUM_rN.md run with: CLAUDE_RESUME=1 ./run_cc.sh ADDENDUM_r2.md R2DONE
set -u; BRIEF=$1; DONE=$2; REPORT=${3:-REPORT.md}; LOG=claude_$(basename "$BRIEF" .md).log
SID_FILE=.cc_session.id; [ -f $SID_FILE ] || python3 -c "import uuid;print(uuid.uuid4())" > $SID_FILE; SID=$(cat $SID_FILE)
TOOLS=(Bash Read Edit Write Glob Grep)
# Block pushes and anything that could read or print secrets. Keep keys in env files that are sourced INSIDE commands only.
DENY=("Bash(git push:*)" "Bash(printenv:*)" "Bash(env)" "Bash(cat *secrets*)" "Read(**/secrets/**)" "Read(**/.env*)")
CL=${CLAUDE_BIN:-claude}; MODEL=${CC_MODEL:-opus}
if [ "${CLAUDE_RESUME:-0}" = 1 ]; then S=(--resume "$SID"); else S=(--session-id "$SID"); fi
$CL -p "$(cat "$BRIEF")" --model "$MODEL" "${S[@]}" --allowedTools "${TOOLS[@]}" --disallowedTools "${DENY[@]}" --permission-mode acceptEdits >> "$LOG" 2>&1
for i in 1 2 3; do   # sessions die on limits/timeouts: resume until the report carries the marker
  grep -q "$DONE" "$REPORT" 2>/dev/null && break
  $CL -p "ultrathink Continue $BRIEF from where you stopped; finish every deliverable and end $REPORT with $DONE." \
     --model "$MODEL" --resume "$SID" --allowedTools "${TOOLS[@]}" --disallowedTools "${DENY[@]}" --permission-mode acceptEdits >> "$LOG" 2>&1
done
echo "EXIT $(date +%H:%M) $(grep -c "$DONE" "$REPORT" 2>/dev/null)" >> "$LOG"
