# Implementation Plan: Midnight feast

## Overview

This list covers the whole feature. `requirements.md` and `design.md` both exist. Task 1 is the pure logic (`src/lib/feast.ts` and `src/lib/feast.test.ts`), which is built and tested. Tasks 2 to 11 are the store, rollover, copy, UI and release gates. None of them is built: a search of `src/` finds no reference to `feast` or `lastFeastSeen` outside `feast.ts` and its test. Tasks 2 to 11 are to be done by Claude Code, not by the morsel-keeper agent.

Two items are not in the approved requirements. The lights-out state (task 8) is flagged in `design.md` as a design extension. The midnight countdown pill (task 9) uses `msToMidnight`, but no requirement asks for a visible countdown, and Requirement 7.4 forbids a countdown on an open jar. Each must be confirmed against the requirements before it is built, and dropped or turned into a requirement change if it cannot be reconciled.

Safety rules from `steering/safety.md` and `steering/creature-rules.md` hold for every UI task: no red, no streak, no shame, no compensation, no limit framing, and no praise for eating less. Hunger stays honesty-only and never reads `feast.ts`.

## Tasks

- [x] 1. Pure logic: `src/lib/feast.ts` and `src/lib/feast.test.ts`
  - [x] 1.1 Write `src/lib/feast.test.ts` first (examples, fast-check properties P1 to P8, module-boundary checks)
    - _Requirements: 10.1 to 10.11_
  - [x] 1.2 Run it before the implementation exists and record the failures below
    - _Requirements: 10.1_
  - [x] 1.3 Write `src/lib/feast.ts` (`CRAVING_KINDS`, `cravingFor`, `cravingMet`, `jarFor`, `cellar`, `pendingFeast`, `msToMidnight`)
    - _Requirements: 1 to 6, 9.1 to 9.4_
  - [x] 1.4 `npx vitest run src/lib` passes with no assertion weakened
    - _Requirements: 10.12_
  - [x] 1.5 `npx tsc --noEmit -p .` has no errors
    - _Requirements: 10.12_

- [ ] 2. Settings field, store derivations and the dismiss action
  - In `src/lib/types.ts`, add `lastFeastSeen?: string` to `Settings`. Leave `DEFAULT_SETTINGS` unchanged, so a missing value means nothing seen yet.
  - Persist it with the rest of `settings` through the existing `db.ts` settings write. `db.ts` stays the only module that imports `idb-keyval`.
  - In `src/lib/store.tsx`, derive `jarFor`, `cellar` and `pendingFeast` from the photos, meals, settings and `now` the store already holds. Store no jar, craving or seal.
  - Expose a `markFeastSeen(day)` action that sets the in-memory `lastFeastSeen` first, then saves settings. If the IndexedDB write fails, keep the in-memory value so the reveal does not return during the session.
  - Confirm `wipe()` removes `lastFeastSeen` along with the settings record.
  - Do not touch `hunger.ts`, `balance.ts`, `care.ts`, `corrections.ts` or `day.ts`.
  - _Requirements: 5.8, 8.6, 9.5, 9.6, 9.7_
  - _Design: Architecture (module rules), Data Models (derived versus stored), Error Handling (storage unavailable)_

- [ ] 3. Midnight rollover in the store and `App.tsx`
  - Run one `setTimeout` of `msToMidnight(now)`. When it fires, set the store's `now` to the current time and set a new timer.
  - On `visibilitychange` to visible, update `now` and reset the timer, so a device that slept through midnight rolls over.
  - Clear the previous timer on every rollover and every reset, so at most one is active. Clear it on unmount.
  - Leave an open Review unchanged at rollover. The meal it logs is filed under its photo's `takenAt` day, as the store already does.
  - _Requirements: 6.4, 6.5, 6.6, 6.7, 6.8_
  - _Design: Morning-after reveal and rollover, Error Handling (clock moved backwards)_

- [ ] 4. Strings in `src/copy.ts`
  - Add craving labels: "something green" (`plants`), "some protein" (`protein`), "something with fibre" (`fibre`), "a food it has not tasted lately" (`new`).
  - Add strings for the reveal sheet, the jar states (sealed, open, empty, craving mark), the shelf, the countdown pill and the lights-out lines. No string goes inline in a screen.
  - Wording must name only a food to add. No shame, streak, "days in a row", compensation, limit, "over", "missed" or "behind" wording, and no copy for a missed craving.
  - Check every new string against the copy-guard hook (`.kiro/hooks/copy-guard.json`, `scripts/hook-copy-guard.mjs`) and the tone lint in `tone.md`, and fix any block.
  - _Requirements: 2.1, 3.11, 7.1, 7.2, 7.3, 8.3, 8.9_
  - _Design: Design decisions 3, Consumers_

- [ ] 5. Morning-after reveal sheet
  - Build a sheet shown when `pendingFeast` is not null: the Pending_Day's jar sealing, its plates, a balance line, and today's craving from `cravingFor(today, meals)`.
  - If the Pending_Day's jar is open, show it open and not sealed.
  - One-tap dismissal with no wait. The app stays usable behind it. Dismiss calls `markFeastSeen(day)`.
  - With `settings.reducedMotion` or the `reduce-motion` class, show the same content without motion.
  - Show the same content with hide-numbers on or off, and never a kcal value.
  - Show no reveal on a first-ever open, and after more than 7 days away show only the latest non-empty day within the last 7.
  - _Requirements: 5.7, 5.8, 5.9, 5.10, 5.11, 5.12, 5.13, 8.10_
  - _Design: Consumers (Reveal sheet), Morning-after reveal and rollover_

- [ ] 6. Cellar shelf in the Days tab (`src/screens/History.tsx`)
  - Render `cellar(today, ...)` as shelves of jars, oldest first. Sealed, open, empty and craving-marked jars must each look different.
  - An empty jar is plain: no dust, cobweb, crack, fade or "missed" label. An open jar looks like it is waiting, with no warning colour.
  - Selecting a non-empty jar opens the existing History day view.
  - With hide-numbers on, show no kcal or macro value.
  - Show no count of consecutive days, no count of sealed jars as a score, and no comparison between days.
  - _Requirements: 4.5, 4.6, 4.7, 4.8, 4.9, 7.3, 7.4_
  - _Design: Consumers (History.tsx), Components and Interfaces (`cellar`)_

- [ ] 7. Craving on the home screen (`src/screens/Today.tsx`)
  - Show today's craving line from `jarFor(today, ...)`, using the copy strings, with the same meaning whether hide-numbers is on or off.
  - When `cravingMet` turns from false to true for today, play the special reaction once and show the mark. Respect reduced motion.
  - When the craving is not met, show no message, no warning, no sad Morsel pose and no red.
  - Keep the care note, the three `CARE_LINKS` and the dismissal behaviour unchanged. Morsel's body size and shape do not change.
  - _Requirements: 3.10, 3.11, 7.2, 8.9, 8.10, 8.11, 8.12_
  - _Design: Consumers (Today.tsx)_

- [ ] 8. Lights-out home state
  - Scope check first: `design.md` calls this an extension that the approved requirements do not cover. Confirm it against `requirements.md` and the brief before building, and record the decision.
  - Derive the state only from the existing `HungerState` (`hunger.offences.length > 0`). A unlogged photo past the 45-minute grace or kcal typed below 60% of `seenKcal` darkens the home screen. It lightens as soon as the offences clear, by feeding the plate or restoring the honest estimate. Nothing is stored and nothing is deleted.
  - No jar, craving, total or low intake may be an input. Peckish and sleepy never dim the screen.
  - Dim the backdrop and the lamp only. Text, buttons and the tab bar keep full contrast and tap targets.
  - Tiers: `full` dims with a gentle flicker, `calm` dims without flicker, and `off` or reduced motion uses a static small tint with the same meaning. It reads the same with numbers hidden.
  - No red, no warning text, no countdown and no prompt to eat. The existing offence list stays the only place that names the plate.
  - _Requirements: 8.2, 8.7, 8.8, 8.9, 8.10, 8.12 (the state itself is not in the approved requirements)_
  - _Design: Lights-out state (design extension, not in the approved requirements)_

- [ ] 9. Midnight countdown pill on the home screen
  - Scope check first: no requirement asks for a visible countdown, and 7.4 forbids one on an open jar. Show it only as a neutral "the day turns over at midnight" pill, attached to the day and not to any jar or plate. If that cannot be reconciled with 7.4, drop the task or ask for a requirements change.
  - Compute the time from `msToMidnight(now)` and update it from the store's `now`, not from a second timer.
  - Neutral colour only. No warning, no red, no urgency, no calorie wording, no "deadline" or loss framing. It is not shown as a penalty for unfed plates.
  - Same content with hide-numbers on or off, and no motion with reduced motion.
  - _Requirements: 6.2, 6.4, 7.2, 7.4, 8.9, 8.10 (the pill itself is not in the approved requirements)_
  - _Design: Components and Interfaces (`msToMidnight`), Consumers (App.tsx)_

- [ ] 10. Gates and safety review
  - Run `npm run typecheck`, `npm test` and `npm run build`. All three must pass with no errors.
  - Work through the review checklist in `steering/safety.md` and record the answers: can any path raise hunger because the user ate little (no), does removing an item or a smaller chip count as under-logging (no), does any UI turn red from a total (no), is the care note reachable and unchanged (yes), does any kcal render with hide-numbers on (no), can any input make Morsel thinner or sadder (no), are the care links current (yes).
  - Check that `hunger.ts` does not import `feast` and that `feast.ts` still passes its boundary tests.
  - _Requirements: 8.1 to 8.12, 10.11, 10.12_
  - _Design: Testing Strategy (module-boundary tests, not covered by automated tests)_

- [ ] 11. Production walk on a phone and a desktop viewport
  - Follow the `verify-production` steering if it is present. Use a phone-width and a desktop-width viewport with the sample day and a sample plate, since judges may have no camera.
  - Walk: the reveal shows once and dismisses in one tap, an open jar shows as waiting with no warning colour, the cellar shows empty, open, sealed and craving-marked jars, a met craving plays its reaction once, a missed craving shows nothing, lights-out darkens with an offence and heals when it clears, controls and text stay legible in all three tiers.
  - Also check reduced motion shows the same content, hide-numbers shows no kcal in the cellar, no streak or comparison appears, and the care note and its three links are unchanged and current.
  - _Requirements: 3.10, 3.11, 4.5 to 4.9, 5.7 to 5.13, 6.4 to 6.8, 7.1 to 7.4, 8.9 to 8.12_
  - _Design: Testing Strategy (not covered by automated tests)_

- [ ] 12. Optional follow-ups: close the test gaps recorded in `design.md`
  - [ ]* 12.1 Strengthen two tests in `src/lib/feast.test.ts`
    - Extend P1 to also remove meals on `day` and assert `cravingFor` is unchanged.
    - Make the safety test "dropping every kcal and gram" change grams too, or rename it to say it only sets kcal to 0.
    - _Requirements: 10.2, 10.3_
  - [ ]* 12.2 Tighten the boundary checks and tags in `src/lib/feast.test.ts`
    - Add an explicit `targetKcal` and `sumItems` string check next to the existing `/kcal/i` check.
    - Add `Feature: midnight-feast, Property N: ...` comment tags to the property tests.
    - _Requirements: 10.11_

## Failures before the implementation existed

With no `src/lib/feast.ts`, the whole file failed to load ("Failed to load url ./feast"), so every test in it failed, including P1 to P6, the `cravingMet` and `msToMidnight` examples and the source-boundary checks. No test ran individually.

After the implementation was added, four tests still failed. All four were mistakes in the tests, not in `feast.ts`, and were fixed in the tests:

- "balance covers every item of the day": one veg item of 320 g counts at most 3 portions, so `veg` is 0.75, not 1. The expected value was corrected to what `computeBalance` documents.
- P2 (kcal), P2 (grams) and the "dropping every kcal" safety property compared whole jars, but `Jar.meals` carries the scaled items. They now compare a jar with the meal payloads reduced to ids. The assertions on `fed`, `unfed`, `sealed`, `empty`, `craving`, `cravingMet` and (for kcal) `balance` are unchanged.

## Notes

- Task 1 is complete. Tasks 2 to 11 are not started. Task 12 is optional.
- Tasks 8 and 9 are outside the approved requirements and need a scope decision before any code is written.
- Tasks marked with `*` are optional and can be skipped.
- Tasks 2 to 3 touch `store.tsx` and are in separate waves. Tasks 5 to 9 share `app.css` or `Today.tsx` and are in separate waves.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["2", "12.1"] },
    { "id": 1, "tasks": ["3", "4", "12.2"] },
    { "id": 2, "tasks": ["5"] },
    { "id": 3, "tasks": ["6"] },
    { "id": 4, "tasks": ["7"] },
    { "id": 5, "tasks": ["8"] },
    { "id": 6, "tasks": ["9"] },
    { "id": 7, "tasks": ["10"] },
    { "id": 8, "tasks": ["11"] }
  ]
}
```
