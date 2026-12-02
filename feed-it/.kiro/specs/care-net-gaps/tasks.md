# Implementation Plan

## Overview

Test-first plan for `requirements.md`. Task 1 writes failing tests, tasks 2 and 3 implement, task 4 re-runs the same tests, task 5 is the full check, task 6 updates the documents that the change supersedes. Task 7 is a follow-up: the product owner agreed that a person returning after a break must not get the note, so the first-day bound moves from the first-ever logged day to the earliest logged day in the last 7 finished days.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 1, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 2, "tasks": ["1.4"] },
    { "id": 3, "tasks": ["2.1", "3"] },
    { "id": 4, "tasks": ["2.2"] },
    { "id": 5, "tasks": ["2.3"] },
    { "id": 6, "tasks": ["4"] },
    { "id": 7, "tasks": ["5", "6.1", "6.2", "6.3"] },
    { "id": 8, "tasks": ["7.1"] },
    { "id": 9, "tasks": ["7.2"] },
    { "id": 10, "tasks": ["7.3"] }
  ]
}
```

## Tasks

- [x] 1. Write failing tests for the new behaviour (tests first)
  - Do NOT edit `src/lib/care.ts` or `src/lib/hunger.ts` in this task. Do NOT edit `src/copy.ts`, `src/screens/*.tsx` or `src/components/*.tsx` at any point in this plan.
  - These tests encode the expected behaviour and MUST fail (or not compile) on the unfixed code. Record the counterexamples.
  - Use fast-check with `now` injected (`NOW = new Date(2026, 9, 31, 19, 0).getTime()`), `targetKcal` from `fc.integer({ min: 24, max: 100 }).map((n) => n * 50)`, and meals placed on `shiftDay(TODAY, -offset)`.

  - [x] 1.1 Care net properties in `src/lib/care.test.ts`
    - Write against the new signature `lowIntakeDays(meals, settings, now)` and `lowIntakeThreshold(settings)`. Import `lowIntakeThreshold` and `ACTIVITY_DAYS` (they do not exist yet, so the file fails to compile, which counts as the failing state).
    - Property 1: for any meals with at least one meal on a chosen day, adding items to that day gives a `lowIntakeDays` that is a subset of the earlier result.
    - Property 2: adding a meal on an empty finished day on or after the first logged day never increases the number of low days.
    - Property 3: every returned day is `>=` the earliest `meal.day`, lies in `shiftDay(TODAY, -1 .. -4)`, is before today, is ordered most recent first, and `lowIntakeDays([], s, NOW)` is `[]`.
    - Property 4: with no meal on `today - 1 .. today - 7`, the result is `[]` and `shouldShowCare` is false.
    - Property 5: earliest meal on or before `today - 5`, logs only on `today - 5 .. today - 7`, gives all four window days low and `shouldShowCare` true when not dismissed.
    - Property 6: `lowIntakeThreshold` is `>= 1000`, equals 1000 for `targetKcal <= 2000` and for `NaN`, `Infinity` and `-Infinity`, equals `0.5 * targetKcal` above 2000. A logged day is low exactly when its total is below the threshold. Raising the target never removes a low day.
    - Property 7: a `careDismissedUntil` on or after today always hides the note. Otherwise `shouldShowCare` equals `lowIntakeDays(...).length >= 3`.
    - Property 8 (care side): `LOW_DAYS_TRIGGER === 3` and `WINDOW_DAYS === 4`.
    - Examples: stopped logging (meals on -6 and -5 only) shows the note; first meal today gives no low days; meals on -1 and -2 only gives 2 low days; target 3000 with 1400 on a logged day is low and 1500 is not; target 1200 with 999 is low and 1000 is not; last log on -8 shows nothing; a `Meal` with zero items counts as a logged day with total 0.
    - Hunger separation: `computeHunger([], meals, NOW)` is level 0, no offences and no bites for any generated meals whose days are all in the past, and `care.ts` is not imported by `hunger.ts` (assert with `readFileSync` on `src/lib/hunger.ts` not containing `from './care'`).
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 3.1, 3.2, 3.3, 3.4, 3.6, 4.1, 4.2, 4.3, 6.1_

  - [x] 1.2 Mood properties in `src/lib/hunger.test.ts`
    - Property 9: for any `now` and `moodFor(0, [], [], now)`: `sleepy` for local hours 23 and 0-5, otherwise `content`; never `peckish` or `full`. `moodFor(1, [], [], now)` is `hungry` and `moodFor(2 or 3, [], [], now)` is `ravenous`.
    - Property 10: keep a copy of the current `moodFor` in the test file as `legacyMoodFor`. For any generated state with at least one photo or meal, `moodFor` equals `legacyMoodFor`.
    - Examples: `moodFor(0, [], [], 14:00)` is `content`; at 02:00 it is `sleepy`; at 23:00 `sleepy`; at 06:00 `content`; a photo from yesterday and no meals at 14:00 is `peckish`.
    - Keep the existing "returns peckish or sleepy only at level 0" property.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 6.1_

  - [x] 1.3 Update the existing tests that encode the old behaviour
    - `src/lib/care.test.ts`: move the example calls to the new signature. Keep "shows with 3 of 4 low days, hides with 2", "999 is low, 1000 is not", "today is excluded", dismissal tests and the `CARE_LINKS` test with the same meaning. Replace P5 / C2 with the rule on a 4-day window. Replace C1 with Properties 3 and 4. Remove C3 (empty days change nothing) and note the reason in a comment. Keep the meal-splitting property and C4.
    - `src/lib/logic.test.ts`: move the three care examples to the new signature and add the stopped-logging case.
    - _Requirements: 3.4, 3.5, 3.7, 4.4, 6.2, 6.3_

  - [x] 1.4 Run the new tests and record the failures
    - Run: `npx vitest run src/lib/care.test.ts src/lib/hunger.test.ts src/lib/logic.test.ts`
    - **EXPECTED OUTCOME**: the new care and first-run mood tests FAIL, the preservation tests (Property 10, dismissal, links) PASS.
    - Document the counterexamples, for example "`moodFor(0, [], [], 14:00)` returned `peckish`" and "stopped-logging case returned no low days".
    - **Result (run before any fix):** 23 failed, 51 passed (74) across `care.test.ts`, `hunger.test.ts`, `logic.test.ts`.
      - Care (21 failures): the old `lowIntakeDays(meals, now)` took `now` as its second argument, so every call with the new `(meals, settings, now)` signature threw `d.getMonth is not a function` (a `Settings` object reached `dayKey`). This covers P1, P2, P3, P4, P5, P6, P6b, P7, the meal-splitting property, the examples (stopped logging, first meal today, -1/-2 only, last log on -8, target 3000 and 1200, zero-item meal, 999/1000, two logged days) and the two `logic.test.ts` care examples. P8 fails because `ACTIVITY_DAYS` is undefined, and `lowIntakeThreshold` does not exist (not caught by vitest, which does not type-check).
      - Mood (2 failures): P9 counterexample `now = 2026-10-31 14:30`, `moodFor(0, [], [], now)` returned `peckish`, expected `content`. The `moodFor(0, [], [], 14:00)` example failed the same way.
      - Passing before the fix, as intended: P10 (`legacyMoodFor` equality), the existing dismissal, C4, `CARE_LINKS`, "hunger is 0 with zero logged kcal and no photos" and "peckish or sleepy only at level 0" tests, plus the hunger-separation tests in `care.test.ts`.
    - _Requirements: 6.1, 6.2, 6.3_

- [x] 2. Implement the care net in `src/lib/care.ts`
  - [x] 2.1 Add the threshold and activity constants
    - Add `export const ACTIVITY_DAYS = 7`. Leave `LOW_INTAKE_KCAL`, `WINDOW_DAYS` and `LOW_DAYS_TRIGGER` unchanged.
    - Add `export function lowIntakeThreshold(settings: Pick<Settings, 'targetKcal'>): number` returning `Number.isFinite(t) ? Math.max(LOW_INTAKE_KCAL, 0.5 * t) : LOW_INTAKE_KCAL`.
    - _Requirements: 2.1, 2.3, 2.4, 3.1_

  - [x] 2.2 Rewrite `lowIntakeDays`
    - New signature: `lowIntakeDays(meals: Meal[], settings: Pick<Settings, 'targetKcal'>, now = Date.now()): string[]`.
    - Return `[]` for no meals. Compute the set of logged days and the activity check over `shiftDay(today, -1 .. -ACTIVITY_DAYS)`. Return `[]` when the check fails. (Superseded by task 7: `first` is the earliest logged day inside the Activity_Window, not the minimum over all meals.)
    - Loop `k = 1 .. WINDOW_DAYS`, most recent first: skip days before `first`; push an unlogged day; push a logged day whose summed item kcal (`sumItems(...).kcal`) is strictly below `lowIntakeThreshold(settings)`.
    - Derive today from `dayKey(now)` only. Never read the clock when `now` is given. Today and future days are never evaluated.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2.1, 2.2, 3.6_

  - [x] 2.3 Update `shouldShowCare`
    - Keep the signature `shouldShowCare(meals, settings, now = Date.now())`. Keep the dismissal check first, then `lowIntakeDays(meals, settings, now).length >= LOW_DAYS_TRIGGER`.
    - Do not touch `CARE_LINKS`, `fullnessWord`, `portionWord`, or any file under `src/screens` and `src/components`. `Today.tsx` already calls `shouldShowCare(s.meals, s.settings, s.now)`.
    - Run `npm run typecheck` and confirm the only errors before fixing tests are the old two-argument calls in tests.
    - _Requirements: 3.2, 3.3, 3.5, 3.7, 4.1, 4.4, 4.5, 4.6, 4.7, 4.8_

- [x] 3. Implement the first-run mood in `src/lib/hunger.ts`
  - After the `level >= 2` and `level === 1` checks, read the hour, then add `if (meals.length === 0 && photos.length === 0) return sleeping ? 'sleepy' : 'content'`, where `sleeping` is `h >= 23 || h < 6`. Leave the rest of `moodFor`, `computeHunger` and `findOffences` unchanged.
  - Do not import `./care` into `hunger.ts`.
  - Update the doc comment of `moodFor` to say the Zero_Data_State is `content` or `sleepy`.
  - _Requirements: 4.1, 4.3, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 4. Verify the tests from task 1 now pass
  - Re-run the SAME tests. Do NOT write new tests to make them pass.
  - Run: `npx vitest run src/lib/care.test.ts src/lib/hunger.test.ts src/lib/logic.test.ts`
  - **EXPECTED OUTCOME**: all pass, including the preservation properties (`legacyMoodFor`, dismissal, `CARE_LINKS`, "hunger is 0 with zero logged kcal and no photos").
  - If a property fails, fix `care.ts` or `hunger.ts`, not the property, unless the property contradicts `requirements.md`.
  - **Result:** all pass (112 of 112 in the full run). One property was narrowed: P2 (Req 2.7) failed with `{"8": []}` plus a new meal on -1, because the first meal inside the 7-day window switches the net on (Req 1.5), so adding a meal can add low days. P2 now requires the net to be active before the addition. Requirements 1.5 and 2.7 conflict on this input; flagged for the product owner. Resolved in task 7.
  - _Requirements: 6.1, 6.2, 6.3_

- [x] 5. Checkpoint: full run
  - Run `npx vitest run` and `npm run typecheck`. Both must pass with no errors.
  - Run `git status` and confirm no change under `src/copy.ts`, `src/screens/` or `src/components/`, and no change to `CARE_LINKS`.
  - Grep `src/` for any remaining two-argument `lowIntakeDays(` call.
  - Ask the user if questions arise.
  - **Result:** `npx vitest run` 112 passed, `npm run typecheck` clean, no remaining two-argument `lowIntakeDays(` call in `src/`. `CARE_LINKS` unchanged. This session did not touch `src/copy.ts`, `src/screens/` or `src/components/` (the working tree already had other uncommitted edits there from the parallel session).
  - _Requirements: 3.7, 4.4, 4.5, 4.8, 6.4_

- [x] 6. Update the superseded documents
  - [x] 6.1 `steering/safety.md` rule 6
    - Replace "Days with no logs are not counted as low days" and "3 of the last 4 logged days" with the new rule: the last 4 finished days, empty days count only on or after the earliest logged day within the last 7 finished days (and nothing counts when nothing was logged in those 7 days), and the threshold is `max(1000, 0.5 * Daily fuel)`. Keep the dismissal wording and the three links as they are.
    - _Requirements: 6.5_

  - [x] 6.2 `steering/creature-rules.md`
    - State that `peckish` needs at least one photo or meal to exist, and that with nothing logged or photographed Morsel is `content` (or `sleepy` at night).
    - _Requirements: 5.3, 6.5_

  - [x] 6.3 `.kiro/specs/care-and-safety/`
    - Update Requirement 1 criteria 2 to 4 and the algorithm and C1, C3 text in its `design.md` to match this spec, or add a pointer to `care-net-gaps` as the current definition.
    - _Requirements: 6.5_

- [x] 7. Follow-up: bound empty days by the earliest logged day in the last 7 finished days
  - Reason: the run 09 P2 counterexample `{"8": []}` plus a meal on -1 showed that a person returning after a break (log 8 days ago, one meal yesterday) got 3 empty break days counted from the first-ever logged day. The product owner agreed this must not show the care note. Requirements 1.2, 1.3, 1.5, 2.7 and the First_Active_Day glossary entry now state the rule.
  - Do NOT edit `src/copy.ts`, `src/screens/*.tsx` or `src/components/*.tsx`.

  - [x] 7.1 Write the failing tests first (test files only)
    - In `src/lib/care.test.ts` add the example "only log 8 days ago plus one meal yesterday gives no low days" (the -8 meal and a 1500 kcal meal on -1; `lowIntakeDays` is `[]` and `shouldShowCare` is false).
    - Restore P2 without the extra precondition: remove the `fc.pre(... some offset <= 7)` line and compute the first active day from logs with offset 7 or less, so `day <= firstActive` is the only bound.
    - Update P3 so `first` is the earliest `meal.day` among meals on `today - 1 .. today - 7`, and add a property that a meal older than the Activity_Window never changes the result.
    - Do NOT edit `src/lib/care.ts` in this task.
    - _Requirements: 1.2, 1.3, 1.5, 2.7, 6.1, 6.5_

  - [x] 7.2 Run the tests and record what failed before the fix
    - Run: `npx vitest run src/lib/care.test.ts`
    - **EXPECTED OUTCOME**: the new example, P3 and P3b fail on the unfixed `care.ts`. Restored P2 is a guard, not a failing test: its bound is now tighter than the old one, so it passes on the old code too. Record the counterexamples here before touching `care.ts`.
    - **Result (before the fix):** 3 failed, 24 passed (27) in `care.test.ts`.
      - Example "only log 8 days ago plus one meal yesterday": `lowIntakeDays` returned `[2026-10-29, 2026-10-28, 2026-10-27]` (the three break days counted from the -8 log), expected `[]`.
      - P3: counterexample `[{"1":[],"8":[]},[],1200]` (a zero-item meal on -1 and one on -8): a returned day was before the earliest meal inside the 7 finished days.
      - P3b: counterexample `[{"1":[]},[],1200,8,[]]` (a meal on -1, then an extra meal on -8): the result grew from `[2026-10-30]` to 4 days, so a meal older than the Activity_Window changed the result.
      - P2 passed before the fix (see above).

  - [x] 7.3 Change `src/lib/care.ts`, then re-run
    - In `lowIntakeDays`, set `first` to the earliest logged day among `shiftDay(today, -1 .. -ACTIVITY_DAYS)` (return `[]` when there is none, which is the existing activity check). Do not use meals older than that or meals today. Update the doc comment.
    - Re-run the SAME tests, then `npx vitest run` and `npm run typecheck`. Do not weaken an assertion.
    - **Result:** `care.test.ts` 27 passed. Full run `npx vitest run` 114 passed (6 files), `npm run typecheck` clean. `git diff` shows no change by this task under `src/copy.ts`, `src/screens/` or `src/components/`.
    - _Requirements: 1.2, 1.3, 1.5, 2.7, 6.4_

## Notes

- Scope: only `src/lib/care.ts`, `src/lib/hunger.ts`, their tests and the three documents in task 6. `src/copy.ts`, `src/screens/*.tsx` and `src/components/*.tsx` stay unchanged because `Today.tsx` already calls `shouldShowCare(s.meals, s.settings, s.now)`.
- Safety: nothing here lets low intake raise hunger or ties appearance to calories. The care net feeds only the Care_Note.
