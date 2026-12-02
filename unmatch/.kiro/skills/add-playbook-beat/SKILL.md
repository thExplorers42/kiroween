---
name: add-playbook-beat
description: Add or change a beat in Unmatch's scam-playbook chat (src/lib/beats.ts) so the match's lines, chips, wrongness level, AI instruction and backstage attribution stay consistent.
---
# Add or change a playbook beat

Unmatch's chat follows the romance-scam playbook in order: mirroring, love_bombing, isolation, emergency, money (`STAGES` in `src/lib/beats.ts`). Each user reply advances one beat.

## Step 1: Pick the stage
Every line must belong to one `StageId`. Do not add stages without updating `STAGES`, the Backstage timeline and `.kiro/steering/red-flags.md`.

## Step 2: Write the beat
In `BEATS`, a beat has:
- `wrong` (0 to 5): drives the palette and glitches. It may only go up from the previous beat.
- `instruction`: what gpt-5-mini should write, or `null` for scripted-only lines. Money asks are always scripted, never model-written.
- `lines(profile)`: the offline fallback. Each line sets `stage` and `uses` (the `Source` keys of the profile details it quotes). Quote the profile exactly; never invent facts.
- `chips(profile, cloneName)`: one to three suggested replies, so the user always knows what to tap.

## Step 3: Keep attribution honest
`uses` feeds the Backstage "fed by" chips and the Clone Report "said" quotes. If a line quotes a prompt, use `prompt0`, `prompt1` or `prompt2` for the matching index.

## Step 4: Check
- `npx tsc -b` and `npm test`.
- Walk the chat with `?skip=chat` using chips only, and again typing free text (the sentence finisher fires from beat 1 to 3).
- Copy follows `.kiro/steering/design-tone.md`: short sentences, no em dashes, the match stays warm and never threatening.
