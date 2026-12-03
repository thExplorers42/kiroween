# Implementation Plan: pairing and demo

Reconciled against the code. A task is ticked only when its code exists and its behaviour is covered by a test or was clearly built by reading the code. Gaps found during reconciliation are added as unticked tasks 14 to 28.

## Overview

Tasks 1 to 11 describe built work. Tasks 12 to 28 are open: gaps between the requirements and the code, missing tests, and an end-to-end walk.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["12", "13", "14", "15", "16", "17", "18", "19", "20", "21", "22", "23", "24", "25", "27"] },
    { "id": 1, "tasks": ["26", "28"] }
  ]
}
```

Tasks 1 to 11 are done and are not scheduled. Task 26 waits for 13, 16 and 23, whose behaviour its tests pin. Task 28 waits for 12.

## Tasks

- [x] 1. Implement `lib/codes.ts`
  - `newCode` (crypto `randomInt`, optional prefix), `normalizeCode`, `prettyCode`. The alphabet has 27 characters.
  - Tests are tracked separately in task 14.
  - _Requirements: 2.1, 2.4_

- [x] 2. Database schema and store
  - `households` table with defaults and cascades in `SCHEMA` of `lib/store.ts`; `createHousehold`, `getHousehold`, `getHouseholdByDeviceCode`, `updateHousehold`, `cleanup`; memory fallback. Covered in part by `tests/store.test.ts`.
  - _Requirements: 1.3, 2.2, 2.6_

- [x] 3. Household API
  - `POST /api/household` with hand validation, clamps and 10 per hour limit; `GET` and `PATCH /api/household/[code]` with `forDevice` and the family-only guard; 240 per minute lookup limit. `PATCH` knock timeout validation is covered by `tests/knock-routes.test.ts`.
  - _Requirements: 1.3, 1.4, 1.10, 1.11, 1.12, 2.2, 2.6, 2.7, 2.8_

- [x] 4. Setup page
  - Three-step wizard with station choice, medicines, alert rules, browser timezone at submit, result card with device code, device link, QR, Dashboard link, sharing hint, `rememberLastCode`.
  - _Requirements: 1.1, 1.2, 1.5, 1.6, 1.7, 1.8, 1.10_

- [x] 5. Pair page
  - 27-key keypad, 8 cells, keyboard input, auto lookup at 8 characters, 404 and network messages, `?code=` prefill, `/home` redirects to `/pair`.
  - _Requirements: 3.1, 3.3, 3.5, 3.6, 3.9_

- [x] 6. Device link on the dashboard
  - Header "Machine code", "Set up the kitchen device" section with link, Copy, QR and its failure messages; QR opens `/home/<device code>`.
  - _Requirements: 3.7, 4.1, 4.2, 4.3, 4.4_

- [x] 7. Demo seeder in `lib/demo.ts`
  - Three medicines, morning dose taken, dose due now, voice counts with a lunch gap, heartbeat, played and unplayed messages, daytime timezone choice. Tests are tracked separately in task 15.
  - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.7_

- [x] 8. Demo API and page
  - `POST /api/demo` with 20 per hour limit; `DemoSplit` with `sessionStorage` reuse, side by side from 1100 px and tabs below, own-tab links, demo controls on the Device and banner on the Dashboard; push only from the demo's own subscription.
  - _Requirements: 5.1, 5.2, 5.11, 5.12, 5.13, 5.14_

- [x] 9. Demo skip ahead
  - `POST /api/household/[code]/demo-skip` with `clockOffsetMin`, 22:30 cap, 403 for non-demo, simulated heartbeat. The non-demo 403 and `keepOnline` heartbeat are covered by `tests/knock-routes.test.ts`; the cap and 409 are not.
  - _Requirements: 5.8, 5.9, 5.10_

- [x] 10. Demo cleanup in the daily cron
  - `cleanup()` deletes `is_demo` households older than 2 days (Postgres cascade); the cron skips demo households when evaluating alerts. Not covered by a test (task 24).
  - _Requirements: 5.15, 5.16_

- [x] 11. Haunt tiers and the dashboard diorama
  - `HAUNT_SCRIPT` and `HauntToggle`; `deriveState`, `HouseDiorama` with lazy three.js and static `.webp` fallback; `motion*` strings on the Device. Built and checked by `npm run ui-check`; `deriveState` has no unit test (task 25).
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

- [ ] 12. Walk the deployed app with Playwright MCP (not built: no walk report or recorded result exists in the repo)
  - `/demo`, `/setup` to `/pair` to `/home`, QR link opens the device.
  - _Requirements: 3.3, 3.7, 5.1, 5.11_

- [ ] 13. Code uniqueness retry (not built: `createHousehold` is called once with no retry on collision)
  - Retry `newCode` up to 5 times for the family code and the device code; make the memory store refuse an existing id.
  - _Requirements: 2.3_

- [ ] 14. Write `tests/codes.test.ts` (not built: the file does not exist)
  - Generated codes match `/^[234679ACDEFGHJKMNPQRTUVWXYZ]{8}$/`; `normalizeCode` accepts "abcd-efgh" and " ABCD EFGH ", rejects 7 characters; `normalizeCode(prettyCode(c)) === c`.
  - _Requirements: 2.1, 2.4_

- [ ] 15. Write `tests/demo.test.ts` (not built: the file does not exist)
  - Run `createDemoHousehold` with the clock pinned to 07:00, 11:00, 16:00 and 23:30 in several zones: one dose taken, one due, unplayed message count 1, `demoTimezone` returns a zone with local hour 9 to 17 or the closest to 13:00.
  - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 16. Reject codes outside the alphabet before any lookup (dropped: pairing codes are now numeric and old letter codes must keep working, so `normalizeCode` deliberately accepts any `[A-Z0-9]{8}`)
  - Check each character against the Code alphabet in `normalizeCode`, so `0`, `O`, `1`, `I`, `L`, `5`, `S`, `8`, `B` give 404 without a store call; add tests.
  - _Requirements: 2.5_

- [ ] 17. Pair keypad meets the 64 px and 22 px rules (not built: keys are 60 px below 480 px; Clear is 16 px and Delete is 18 px text)
  - Raise `.keypad .key` to at least 64 by 64 px and the Clear and Delete labels to at least 22 px; keep 16 px gaps.
  - _Requirements: 3.2_

- [ ] 18. Pair error line and clearing (not built: the message differs from the specified text, English only, and boxes are not cleared)
  - Move the "not found" line into `lib/i18n.ts` for all four languages, use the agreed wording, clear the cells on 404.
  - _Requirements: 3.4_

- [ ] 19. Remember the device code and skip pairing next time (not built: nothing stores the device code, and `/` and `/pair` do not redirect)
  - Save the device code in `localStorage` when `/home/<code>` loads successfully, and redirect `/pair` to it; keep a way to pair another house.
  - _Requirements: 3.8_

- [ ] 20. Setup page gaps (not built: no timezone field, no medical-device note on `/setup`, over-long names are cut silently)
  - Show the detected timezone as an editable field, add the "Not a medical device" sentence to the wizard, and reject names over 40 characters with a message in the form and a 400 in `POST /api/household`.
  - _Requirements: 1.2, 1.9, 1.11_

- [ ] 21. Family link and warning on the dashboard (not built: only the one-time hint on the setup result card exists)
  - Show the family link with a Copy button and the sentence that anyone with the link can see the dashboard and leave messages; show the family code as `XXXX-XXXX` text on the setup result card.
  - _Requirements: 1.6, 4.5_

- [ ] 22. Stricter lookup limit for code guessing (not built: the built limit is 240 per minute shared with polling)
  - Add a separate per-IP limit for lookups that miss (404), for example 30 misses per minute, without limiting polling for a known code.
  - _Requirements: 2.8_

- [ ] 23. Stop the family code opening the Device (not built: `loadHouse` accepts both codes on `/home`)
  - Decide whether `/home/<family code>` should be refused; if so, use the device code only for the Device and Pair routes, and add a test that `forDevice` output never includes the family code.
  - _Requirements: 2.7_

- [ ] 24. Tests for demo skip cap and cleanup (not built: no tests exist)
  - `demo-skip` caps at 22:30 and returns 409 under 10 minutes left; the device code gets 404; `store().cleanup()` removes demo households older than 2 days and keeps newer demos and real households; the cron skips demos.
  - _Requirements: 5.8, 5.9, 5.15, 5.16_

- [ ] 25. Unit test for `deriveState` (not built: no test exists)
  - Mood, window states across waking hours (including sleep after midnight), dose cards capped at 6, LED flag, and spirit spot for calm, watch, alert and a waiting knock.
  - _Requirements: 6.2_

- [ ] 26. Route tests for household and demo creation (not built: no test exists)
  - `POST /api/household` defaults, clamps, both names required, 429 after 10 per hour; `POST /api/demo` 201 and 429 after 20 per hour; `GET` with the device code hides the family code and phone.
  - _Requirements: 1.3, 1.4, 1.10, 1.12, 2.2, 2.6, 2.7, 5.1, 5.14_

- [ ] 27. Show a missed dose on first load of the demo (not built: the demo starts with a dose due, and a missed dose needs Skip ahead)
  - Decide whether the first load should already show a missed dose; if yes, seed one and update `tests/demo.test.ts`; if no, keep the requirement note and the demo banner text.
  - _Requirements: 5.7_

- [ ] 28. Haunt tier and demo reuse checks (not built: no automated check exists)
  - Walk `/demo` at 390 px and 1280 px with `full`, `calm` and `off`, with and without `prefers-reduced-motion`; confirm the static image appears for `off`; confirm reopening `/demo` in the same tab reuses the household.
  - _Requirements: 5.2, 5.11, 6.3, 6.4, 6.5_

## Notes

- Assumption: a task is ticked when its code exists and was verified by reading it, or a test in `tests/` covers it. Tasks 2, 3 and 9 are only partly covered by tests; the uncovered parts are tasks 24 and 26.
- Task 12 is deliberately unticked: no Playwright walk result is recorded under the spec or in the README.
