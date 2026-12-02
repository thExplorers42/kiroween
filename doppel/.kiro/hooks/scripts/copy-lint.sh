#!/bin/sh
# Mechanical copy checks for one UI file, from .kiro/steering/voice-and-tone.md.
# Usage: copy-lint.sh <file>. Exit 1 with findings on stderr.
f="$1"
[ -f "$f" ] || exit 0
found=0
report() { echo "$1" >&2; found=1; }
hits=$(grep -nE '—|–' "$f")
[ -n "$hits" ] && report "Em or en dash in copy (use a period or comma):
$hits"
hits=$(grep -nE '[“”‘’]' "$f")
[ -n "$hits" ] && report "Curly quotes (use straight quotes):
$hits"
hits=$(grep -niE '\b(oops|whoops|unlock|supercharge|seamless|leverage|delve|empower|ai-powered|magic(al)?)\b' "$f")
[ -n "$hits" ] && report "Banned or salesy words in copy:
$hits"
hits=$(grep -nE '>[^<{}]*[A-Za-z]![[:space:]]*<' "$f")
[ -n "$hits" ] && report "Exclamation mark in UI text (only allowed inside quoted messages):
$hits"
hits=$(grep -nE 'className="[^"]*twin-whisper[^"]*"[^>]*>[^<]*[A-Z]' "$f")
[ -n "$hits" ] && report "Twin whisper with a capital letter (the twin speaks in lowercase):
$hits"
[ $found -eq 0 ] && echo "copy-lint: $f clean"
exit $found
