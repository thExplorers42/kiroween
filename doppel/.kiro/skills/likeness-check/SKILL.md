---
name: likeness-check
description: Score one or more texts for how much they sound like a Doppel twin, using the real likeness() from lib/style.ts. Use when judging drafts, fallback output, game answers, seed content or UI whispers against Mara or against a corpus file, or when tuning LIKENESS weights.
---

# Likeness check

Doppel's TONGUE scores text against a `StyleProfile` with `likeness()` and explains it with `likenessBreakdown()` in `lib/style.ts`. This skill runs that exact code from the command line, so a judgment about "does this sound like Mara" is a number, not a guess.

## Step 1: pick the profile

- Default: Mara, computed from `DEMO_SAMPLES` in `lib/seed.ts`.
- A saved profile: `--profile lib/__fixtures__/mara-profile.json`.
- Any writer: `--corpus path/to/messages.txt`, one message per line. Use only text the user wrote themselves.

## Step 2: score

```sh
node --experimental-strip-types .kiro/skills/likeness-check/scripts/likeness.ts "text one" "text two"
```

Or pipe one text per line on stdin. $ARGUMENTS, when given, are the texts to score.

The script prints the profile summary, then one line per text with its score from 0 to 100 and the two weakest parts of the breakdown, then the average.

## Step 3: read the result

- 80 or more: sounds like them.
- 60 to 79: close, check the two weakest parts.
- Under 60: does not sound like them.

When a draft scores low, quote the weakest parts and suggest the smallest edit that fixes them, such as lowercasing, dropping the final period or swapping "lol" for their laugh. When tuning weights in `lib/style.ts`, run the script on Mara's own held-out messages and on a few formal sentences before and after, and report both averages.

## Rules

- Never score or profile text the user did not write, except fixed test sentences.
- Do not print message text from a user's private corpus into logs or commit messages. Report scores and counts.
