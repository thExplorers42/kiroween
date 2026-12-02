#!/bin/sh
# Mechanical privacy checks for one server file, from .kiro/steering/consent-and-labelling.md.
# Usage: privacy-grep.sh <file>. Exit 1 with findings on stderr.
f="$1"
[ -f "$f" ] || exit 0
found=0
report() { echo "$1" >&2; found=1; }
case "$f" in
  *lib/server/log.ts) ;;
  *) hits=$(grep -nE 'console\.(log|info|warn|error|debug)' "$f")
     [ -n "$hits" ] && report "Direct console call. Use log() from lib/server/log.ts, which cannot carry message text:
$hits" ;;
esac
case "$f" in
  *lib/server/*) grep -q 'import "server-only"' "$f" || report "lib/server file is missing import \"server-only\" on top." ;;
esac
hits=$(grep -nE 'NEXT_PUBLIC_[A-Z_]*(KEY|SECRET|TOKEN|DATABASE)' "$f")
[ -n "$hits" ] && report "Secret exposed with NEXT_PUBLIC_:
$hits"
hits=$(grep -niE 'reference_audio|speaker_audio|voice_id|voice_clone|clone|custom_voice|ref_audio' "$f")
[ -n "$hits" ] && report "Possible voice cloning parameter (only STOCK_VOICES are allowed):
$hits"
hits=$(grep -nE 'writeFile|createWriteStream|@vercel/blob|put\(' "$f")
[ -n "$hits" ] && report "Possible write of request data to disk or Blob (audio and text must stay in memory):
$hits"
hits=$(grep -nE '"user"\s*:|user:\s*' "$f" | grep -iE 'model|openai|completion|body' )
[ -n "$hits" ] && report "Possible user identifier sent to the model provider:
$hits"
[ $found -eq 0 ] && echo "privacy-grep: $f clean"
exit $found
