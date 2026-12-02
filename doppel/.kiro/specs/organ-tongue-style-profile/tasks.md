# Implementation Plan

## Overview

The code for most of this spec exists. Tasks confirm it with tests, add the missing fixture files, and fix the four cases in the design's Open issues. Tasks marked Fix change behaviour. Every checkbox starts unchecked.

## Tasks

- [ ] 1. GUT: parse text, WhatsApp exports and zips
  - [ ] 1.1 Extend `lib/parse.test.ts` for plain text sampling
    - Cover paragraph splitting, both prose-joining rules, the 1,200 character cut, in-call dedupe, id stability, source passthrough and `newId` shape
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9_
  - [ ] 1.2 Extend `lib/parse.test.ts` for WhatsApp parsing
    - Add year-first dates, four-digit years, day-first versus month-first inference, invisible mark stripping, edited marker, every system line kind, invalid date without `at`, sender ordering, and the detection threshold
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10_
  - [ ] 1.3 Extend `lib/parse.test.ts` for own lines and context
    - Cover the 12 hour gap, the 280 character cut, runs of the user's own messages, no other sender stored as a sample, and identical ids on a second parse
    - _Requirements: 3.13, 3.14, 3.15, 3.16_
  - [ ] 1.4 Write `lib/unzip.test.ts`
    - Build stored and deflated archives in memory; check the `_chat.txt` preference, the `.txt` fallback, and `null` for no entry, no end record and an unsupported method
    - _Requirements: 1.5, 1.6, 1.7_
  - [ ] 1.5 Fix: list every sender in the picker in `app/(app)/feed/page.tsx`
    - Status 2 Dec: the lead removed `slice(0, 8)`, so every sender is listed. The test case with more than 8 senders is not written yet, so this stays open
    - Remove `slice(0, 8)`; keep the list scrollable at 390 px with 44 px rows
    - Add a case with more than 8 senders where the user is the least active
    - _Requirements: 3.12_

- [ ] 2. TONGUE: profile and likeness tests
  - [ ] 2.1 Extend `lib/style.test.ts` for `computeProfile`
    - Add order invariance on shuffled input, bucket edges, rounding digits, empty input, emoji and laugh and shorthand lists, opener minimum, tie ordering, URL removal
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 4.13, 4.14_
  - [ ] 2.2 Check that parse, unzip and style stay offline
    - Grep `lib/parse.ts`, `lib/unzip.ts`, `lib/style.ts` and `app/(app)/anatomy/page.tsx` for `fetch`, `lib/server` and `XMLHttpRequest`; add the check to the privacy-audit script if it is not covered
    - _Requirements: 1.9, 4.15, 6.11_
  - [ ] 2.3 Extend `lib/style.test.ts` for `likeness` and `likenessBreakdown`
    - Cover the 0 to 99 integer bounds, blank text giving 0, empty profile giving 50, determinism, the caricature bonus, short text shrink, small corpus shrink, the soft ceiling, penalties for formal phrases and spelled-out shorthand, and the breakdown labels and empty cases
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 3. Mara fixture and calibration
  - [x] 3.1 Add `scripts/fixtures.ts` and the `fixtures` script in `package.json`
    - Write `computeProfile(DEMO_SAMPLES)` to `lib/__fixtures__/mara-profile.json` with sorted keys, 2-space indent and a final newline
    - Run it twice and confirm byte-identical output; run `npm run fixtures` once to create the file
    - _Requirements: 9.1, 9.2, 9.5_
  - [x] 3.2 Write `lib/fixtures.test.ts` fixture comparison
    - Fail with one line per differing field, and with a hint to run `npm run fixtures` when the file is missing
    - _Requirements: 9.3, 9.4, 9.5_
  - [ ] 3.3 Fix: add Mara calibration to `lib/fixtures.test.ts`
    - 5-fold held-out average of at least 70 and formal sentences at 35 or less on `DEMO_SAMPLES`
    - If a number misses, adjust only the likeness weights in `lib/style.ts`, rerun `npm run fixtures` and `npm test`, and record before and after
    - _Requirements: 5.8, 5.9, 9.6_

- [ ] 4. Feed screen
  - [ ] 4.1 Check the consent gate on `app/(app)/feed/page.tsx`
    - With no `doppel.consent.v1`, only the consent prompt renders and no sample reaches `saveTwin`
    - _Requirements: 1.1, 8.7_
  - [ ] 4.2 Check intake and error copy with the Playwright MCP server at 390 px
    - Paste, `.txt`, WhatsApp `.txt`, WhatsApp `.zip`, a zip with no text, an unreadable file, a WhatsApp-looking file with no messages; confirm no network request carries the file
    - _Requirements: 1.2, 1.3, 1.4, 1.7, 1.8, 1.9, 3.11_
  - [ ] 4.3 Check the pending list
    - Duplicates against saved and pending samples, the 2,000 cap, the `gut` and `tongue` pulses, the demo twin not being extended, and the name filled from the picked sender
    - _Requirements: 1.10, 1.11, 1.12, 1.13, 3.12, 3.17_
  - [ ] 4.4 Check build and save
    - Preview line, the 5 sample floor, the rough sketch note under 40, the save and redirect to `/anatomy?new=1`, and the storage-full path with vectors dropped
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_
  - [ ] 4.5 Fix: label the parse summary `Fig. 2 · Gut, chat parser`
    - Use the `.label` class in sentence case source; replace "Gut digested N messages"; show the label for paste and file results
    - _Requirements: 1.14_
  - [ ] 4.6 Check `wipeAll()` against the twin
    - After a wipe, `/anatomy` shows its empty state and no `doppel.*` key remains
    - _Requirements: 8.6_

- [ ] 5. Anatomy screen and organ strip
  - [ ] 5.1 Check loading, header and organ tallies on `app/(app)/anatomy/page.tsx`
    - Loading line before hydration, header fields, demo mark, voice notes label, GUT, EAR and MEM tallies, dimmed EAR and MEM cards at 0
    - _Requirements: 6.1, 6.3, 6.5_
  - [ ] 5.2 Fix: use the steering empty-state copy
    - Text "No specimen yet. Feed it at least 20 messages.", keep both buttons
    - Ask the owner whether to raise the build gate from 5 to 20 in `app/(app)/feed/page.tsx`; if yes, change criterion 8.2 and its test
    - _Requirements: 6.2_
  - [ ] 5.3 Check the cards and the tongue test
    - Histogram, seven habit rates as percentage text, laugh, emoji, words, phrases, openers, shorthand, the empty lines, and a probe of 400 characters with meter and breakdown
    - _Requirements: 6.4, 6.6, 6.7, 6.8_
  - [ ] 5.4 Fix: add `Fig. 4 · Tongue, stylometry` and `Fig. 2 · Gut, chat parser` labels
    - On every TONGUE card and the tongue test meter, and on the GUT tally; replace the bare `TNG` tag text for screen readers
    - _Requirements: 6.9_
  - [ ] 5.5 Check the organ strip with the Playwright MCP server
    - Seven cells in order, lit while a feed action runs, used marks after, sheet toggle with `aria-expanded`, `×N`, "idle" and "stand-in" status, highlight prop
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_
  - [ ] 5.6 Check layout at 390 px
    - Anatomy cards in one column, no horizontal scroll, and the organ strip in the header of every `(app)` screen
    - _Requirements: 6.10, 7.8_

## Notes

- Fix tasks map to the design's Open issues: 1.5 is issue 2, 4.5 and 5.4 are issue 1, 5.2 is issue 3, 3.3 is issue 4.
- Tasks 1.5 and 4.5 edit `app/(app)/feed/page.tsx`, and 5.2 and 5.4 edit `app/(app)/anatomy/page.tsx`, so they sit in different waves.
- Run `npm test` and `npm run typecheck` after each wave. Prefer a Vercel preview for the Playwright checks.
- Copy changes must follow `.kiro/steering/voice-and-tone.md`: no em dashes, sentence case, labels set with the `.label` class.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.4", "1.5", "2.1", "2.2", "3.1", "5.2"] },
    { "id": 1, "tasks": ["1.2", "2.3", "3.2", "4.5", "5.4"] },
    { "id": 2, "tasks": ["1.3", "3.3", "4.1", "4.2", "5.1", "5.3"] },
    { "id": 3, "tasks": ["4.3", "4.4", "4.6", "5.5", "5.6"] }
  ]
}
```
