# Implementation Plan: import-catches-you (bugfix)

## Overview

Write the failing test first, freeze a reference of the old engine, add the origin to the engine and helper, then thread it through the store, App, the importer, shake-off and the tape. Language is TypeScript. Run tests with `npx vitest run`, then `npm run lint` and `npm run build`.

## Tasks

- [x] 1. Reproduce and preserve
  - [x] 1.1 Add a failing exploration test to `src/lib/__tests__/follower.test.ts`
    - Fixture: one 1 km walk ending today, one imported 2 km walk 21 days earlier, pace 3500, no origin
    - Assert the current behaviour is the bug (`catches >= 1` or `caught`), then flip the assertion to the expected values once task 2 lands (not caught, `catches === 0`)
    - _Requirements: 1.1, 1.2, 1.3_
  - [x] 1.2 Freeze `legacySimulate` in `src/lib/__tests__/follower.property.test.ts`
    - Copy the current `simulate` body into the test file as a reference, before touching `follower.ts`
    - **Property O1: output without an origin equals `legacySimulate`** for all generated inputs
    - **Validates: Requirements 3.1, 3.4**

- [x] 2. Engine and helper in `src/lib/follower.ts` and `src/lib/types.ts`
  - [x] 2.1 Add `Origin` and `AppData.origin?` to `types.ts`
    - _Requirements: 2.1, 3.6_
  - [x] 2.2 Add the optional `origin` argument to `simulate`
    - Origin branch: `L0`, clamped `f0`, `t0 = origin.at`, pinned state when `now < origin.at`
    - Leave the no-origin path as it is (same `t0`, `f`, `L` lines)
    - _Requirements: 2.4, 3.1, 3.4_
  - [x] 2.3 Add `originAfterImport` and export `completedDistance` if needed
    - Formula `min(total, max(leadBefore, weekWalked, pace))`, `dist = total - lead`, `at = now`
    - Week window by walk `end` in `(now - 7 days, now]`
    - _Requirements: 2.1, 2.2, 2.3, 2.7_
  - [x] 2.4 Add `origin?` to `shakeOffFor` and pass it to `simulate`
    - _Requirements: 3.3, 3.4_
  - [x]* 2.5 Add properties O2 to O10 and the example tests from the design
    - O2 not caught at origin, O3 catches only after origin, O4 lead formula, O5 never closes the gap, O6 bug condition never caught, O7 determinism and shuffle, O8 engine rules with an origin, O9 clamp, O10 pinned before origin
    - **Validates: Requirements 1.1, 1.2, 1.3, 2.2, 2.3, 2.4, 2.6, 3.4**

- [x] 3. Checkpoint
  - Run `npx vitest run`; P1 to P10, O1 to O10 and all example tests pass, ask the user if questions arise.

- [x] 4. Persistence in `src/lib/store.ts`
  - [x] 4.1 Validate `origin` in `load()` and in the Settings JSON import path
    - Keep only when `at` and `dist` are finite and `dist >= 0`; otherwise drop
    - Add example tests: malformed origin dropped, missing origin loads unchanged, valid origin round-trips through `save`/`load`
    - _Requirements: 3.6_

- [x] 5. Wire the app
  - [x] 5.1 `src/App.tsx`: pass `data.origin` to `simulate` (and add it to the memo deps), to `shakeOffFor`, and to `Tape`
    - _Requirements: 2.4, 3.3_
  - [x] 5.2 `src/App.tsx` `onImportWalks`: compute the origin inside the `setData` updater with `originAfterImport` and save it with the walks
    - Leave `stalls`, `settings`, `clockOffset`, `lastTapeAt` unchanged; keep the flash message
    - _Requirements: 2.1, 2.6_
  - [x] 5.3 `src/components/Tape.tsx`: accept `origin?` and pass it to `simulate`
    - _Requirements: 2.4_

- [x] 6. Preview in `src/components/GpxImport.tsx` and `Walks.tsx`
  - [x] 6.1 Add the `origin?` prop (Walks passes `data.origin`); compute `before` with it and `after` with `originAfterImport`
    - The lead line shows `before.lead → after.lead`; the "start of the trail" case shows the Import lead
    - _Requirements: 1.4, 2.5, 2.7_
  - [x] 6.2 Update `src/components/__tests__/GpxImport.test.tsx`
    - Importing a walk from 3 weeks ago before an existing walk shows a non-zero lead after and no caught message
    - The preview's `after.lead` equals the lead `App` gets after confirm for the same inputs (call `originAfterImport` with both)
    - Calm wording stays neutral
    - _Requirements: 1.4, 2.5, 3.7_

- [ ] 7. Final checkpoint
  - Run `npx vitest run`, `npm run lint`, `npm run build`
  - Manual check with the `chase-qa` skill: real mode, one walk today, import a walk from 3 weeks ago; the preview shows a non-zero lead after, confirm does not open the caught overlay, Caught stays at 0×
  - Check that the demo seed (rest day catch) still shows its catch
  - _Requirements: 2.6, 3.2, 3.3_

## Revision 2 tasks (judge review)

- [x] 8. Revise the engine for Revision 2
  - [x] 8.1 Add `catches?: number` to `Origin` in `types.ts`
    - _Requirements: 2.4r, 2.8_
  - [x] 8.2 `simulate`: add `origin.catches ?? 0` to the returned `catches`, including the pinned state
    - _Requirements: 2.4r_
  - [x] 8.3 `originAfterImport`: lead is `min(total, max(leadBefore, pace / 24))`, drop `weekWalked`, return `catches` from before the import
    - _Requirements: 2.2r, 2.3r, 2.6r_
  - [x] 8.4 `validOrigin` in `store.ts`: accept a finite integer `catches >= 0`, drop an origin with an invalid one, keep an origin without it unchanged
    - _Requirements: 2.8, 3.8_
- [x] 9. Update tests
  - [x] 9.1 Rewrite O2 to O6 and O10 in `follower.property.test.ts` for the new formula and add O11 (catches never decrease), O12 (repeat import changes nothing) and O13 (old origin equals `catches: 0`). Do not edit P1 to P10 or O1.
    - _Requirements: 2.2r to 2.4r, 2.9, 3.8_
  - [x] 9.2 Update the "import catches you" examples in `follower.test.ts` (lead formula, catches preserved, caught user gets one hour) and add the examples from the design
    - _Requirements: 1.5, 1.6, 2.2r, 2.6r_
  - [x] 9.3 Add `validOrigin` tests for `catches` in `store.test.ts`
    - _Requirements: 2.8_
  - [x] 9.4 Fix `GpxImport.test.tsx` expectations that depend on the old formula (none needed: they assert a non-zero lead and preview equals confirm, both still true)
    - _Requirements: 2.5_
- [x] 10. Revision 2 checkpoint
  - Run `npx vitest run`, `npx tsc -b`, `npm run lint`, `npm run build`, `node scripts/ui-check.mjs`; all green, then tick tasks 8 to 10

## Notes

- Tasks marked `*` are optional for a faster fix; tasks 1.2 and 2.5 are the proof that existing behaviour is preserved, so keep 1.2.
- Do 1.2 before 2.2. The reference copy must be taken from the unmodified `simulate`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "2.3"] },
    { "id": 3, "tasks": ["2.4", "2.5"] },
    { "id": 4, "tasks": ["3"] },
    { "id": 5, "tasks": ["4.1", "5.3"] },
    { "id": 6, "tasks": ["5.1", "5.2"] },
    { "id": 7, "tasks": ["6.1"] },
    { "id": 8, "tasks": ["6.2"] },
    { "id": 9, "tasks": ["7"] }
  ]
}
```
