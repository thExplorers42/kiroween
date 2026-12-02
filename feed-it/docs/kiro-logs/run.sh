#!/bin/bash
# usage: run.sh <logname> [--agent X] "<prompt>"
name=$1; shift
cd "$(dirname "$0")/../.."
{ echo "\$ kiro-cli chat --no-interactive --trust-all-tools $*"; echo "--- $(date -u +%FT%TZ)"; } > docs/kiro-logs/$name.log
~/.local/bin/kiro-cli chat --no-interactive --trust-all-tools "$@" 2>&1 | sed -e 's/\x1b\[[0-9;]*[a-zA-Z]//g' >> docs/kiro-logs/$name.log
echo "--- exit ${PIPESTATUS[0]} $(date -u +%FT%TZ)" >> docs/kiro-logs/$name.log
