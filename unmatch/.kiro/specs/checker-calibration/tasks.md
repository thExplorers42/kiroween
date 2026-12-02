# Implementation Plan

## Overview

Calibrate the Check a match rule engine so ordinary phrases no longer reach High, direct asks always do, and love-bombing phrases are caught. Steering changes first, then `src/lib/redflags.ts`, then the built copy used by the `scam-check` MCP server, then tests.

## Tasks

- [x] 1. Update the steering file first
  - In `.kiro/steering/red-flags.md`, rewrite the "Risk levels" table: High is a direct ask, or two or more categories with score >= 5 where at least one hit is not weak. Define "direct ask" and "weak hit". Single-category or all-weak results are at most Elevated
  - Update the `money_request` description ("I'll pay you back" alone is a weak hit) and the `love_bombing` examples. No category id, name or weight changes
  - _Requirements: 1.7, 2.7_

- [x] 2. Recalibrate `analyse()` in `src/lib/redflags.ts`
  - Add optional `direct` and `weak` pattern subsets to `FlagDef`, and optional `direct` / `weak` markers on `Hit`. Exported names and the result shape (`hits`, `byFlag`, `score`, `level`) stay the same
  - Mark direct asks: request verb plus money, gift cards or a crypto platform. Mark weak hits: "pay you back", payment service names, bare gift card or crypto or "investment" words, and WhatsApp-style "text me on" phrases
  - Level: `high` for any direct ask, or two or more categories with score >= 5 and not all hits weak. Otherwise Elevated at score >= 2, else Low
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 3.7_

- [x] 3. Add the missing love-bombing patterns
  - Add "known you forever", "never met anyone like you", "hey beautiful/gorgeous" (with optional comma) and "can't stop thinking about/of you" (straight or curly apostrophe, or none) to `love_bombing`
  - _Requirements: 1.5, 1.6, 2.6_

- [x] 4. Rebuild `powers/romance-scam-check/lib/redflags.mjs`
  - Regenerate from `src/lib/redflags.ts` with `npx esbuild src/lib/redflags.ts --format=esm --target=es2020 --outfile=powers/romance-scam-check/lib/redflags.mjs`
  - _Requirements: 2.8_

- [x] 5. Add `src/lib/redflags.test.ts`
  - Cases: the judge's message is not High, direct money, gift card and crypto platform asks are High, lone "pay you back" and lone "WhatsApp" are at most Elevated, each new love-bombing phrase is flagged, `.ts` and `.mjs` outputs match
  - Regression cases: `SCAM_EXAMPLE` High with 9 of 10 categories, `NORMAL_EXAMPLE` Low with no hits, score from distinct categories, overlaps dropped
  - _Requirements: 2.9, 3.1, 3.2, 3.3, 3.5_

- [x] 6. Verify
  - Run `npx vitest run`: 7 files, 74 tests pass. `npx tsc -b` reports no errors
  - Do not commit or deploy as part of this task

## Notes

- Requirements 3.6 and 3.8 are unchanged by this work: no UI, reporting link or copy files were edited.
- After the next deploy, paste the judge's message into Check a match on production to confirm it is no longer High.
