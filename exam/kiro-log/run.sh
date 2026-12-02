#!/bin/zsh
# Usage: kiro-log/run.sh <NN-name> [--mode spec] [--agent x] "<prompt>"
# Runs Kiro CLI headless from the exam folder and saves prompt, output and exit code to kiro-log/<NN-name>.txt
cd "$(dirname "$0")/.." || exit 1
name="$1"; shift
log="kiro-log/$name.txt"
{
  echo "# $(date -u +%Y-%m-%dT%H:%M:%SZ)  kiro-cli chat --no-interactive --trust-all-tools --trust-workspace $*"
  echo
} > "$log"
~/.local/bin/kiro-cli chat --no-interactive --trust-all-tools --trust-workspace "$@" >> "$log" 2>&1
code=$?
echo "\n# exit $code  $(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$log"
exit $code
