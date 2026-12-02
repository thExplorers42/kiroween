# Implementation Plan

## Overview

The knock is built bottom-up: types and storage, pure logic with tests, spirit lines, routes, device, dashboard, demo controls, privacy steering, then an end to end walk. Every task links to the acceptance criteria in `requirements.md`. No new runtime dependency is added. Tasks marked with `*` are tests and can be done in the same pass as the code they cover.

## Tasks

- [x] 1. Add the types and the household column
  - Add `"knock"` and `"knock_answered"` to `EventKind` and `"knock_unanswered"` to `AlertReason` in `lib/types.ts`.
  - Add `Household.knockTimeoutMin`, `KnockState`, `KnockStatus`, and the new `HouseStatus` fields `knock` and `knockNextAllowedAt`.
  - Append `alter table households add column if not exists knock_timeout_min int not null default 15` to `SCHEMA` in `lib/store.ts`; update `toHousehold`, `createHousehold`, and the `updateHousehold` column map.
  - Update the memory store so it returns the default 15 and accepts the same updates.
  - Pass `knockTimeoutMin: DEFAULT_KNOCK_TIMEOUT_MIN` from `app/api/household/route.ts` and `lib/demo.ts`.
  - _Requirements: 8.1, 8.5, 8.6, 9.1, 11.3_

- [x] 2. Write the pure knock logic in `lib/status.ts`
  - [x] 2.1 Add the constants and `latestKnock`, `knockCooldown`, `knockStatus`, `pendingKnock`
    - Constants: timeout default 15, min 5, max 60, cooldown 5 minutes, window 120 minutes.
    - State order: answered, expired, unanswered (age at least the timeout and device online), waiting.
    - Cooldown allows at exactly 300 seconds and returns `retryAfterSec` otherwise.
    - _Requirements: 2.1, 2.2, 2.3, 2.6, 7.2, 7.3, 7.7, 7.8, 7.10_
  - [x] 2.2 Wire the knock into `computeStatus`
    - Skip `knock` events in the `lastSeen` loop so a family tap never counts as device presence.
    - Return `knock` and `knockNextAllowedAt` on the status.
    - Add the watch alert "No answer to your knock" with key `knock_unanswered:<id>` and `push: true` when the state is `unanswered`.
    - _Requirements: 7.1, 7.4, 7.6, 7.9, 9.5_
  - [x]* 2.3 Write tests for the knock state and alert in `tests/knock.test.ts`
    - Exactly 15:00 gives the alert, 14:59 does not; timeouts 5 and 60 boundaries; offline device (11 minutes) gives no alert; online at exactly 10:00 gives the alert.
    - A recent knock plus an old heartbeat keeps the device offline.
    - Answer wins over expiry; answer for an older knock leaves the newer knock waiting; window expiry at 120:00; newest knock wins; mood is watch, and alert when a missed dose is also present.
    - Seeded loop over ages 0 to 200 minutes and timeouts 5 to 60 checks the state order.
    - Same events in `Asia/Kolkata` and `Pacific/Auckland` give the same state.
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.6, 7.7, 7.8, 7.9, 7.10, 8.1, 9.5_
  - [x]* 2.4 Write tests for the cooldown in `tests/knock.test.ts`
    - 4:59 is blocked with `retryAfterSec` 1; exactly 5:00 is allowed; no knock is allowed; a future-stamped knock is blocked.
    - An early answer does not shorten the cooldown.
    - _Requirements: 2.1, 2.2, 2.3, 2.6_

- [x] 3. Add the spirit lines and phrase matching to `lib/i18n.ts`
  - Add `iAmFine`, `knockHint`, `knockLine`, `knockThanks` to `Dict` and to `en`, `hi`, `es`, `pl` using the draft strings in the design; Hindi in Devanagari, neutral verb forms.
  - Add `saysFine(lang, text)` with per-language patterns, the English list for every language, and a negation guard that wins.
  - Flag the Hindi and Polish lines for native review in a code comment.
  - _Requirements: 3.2, 4.2, 5.2, 5.3, 5.6, 12.1, 12.2, 12.3, 12.5_

- [x]* 4. Write tests for i18n and phrase matching
  - Extend `tests/i18n.test.ts`: every new key exists and is non-empty in all four languages; `knockLine` and `knockHint` contain the relation and the name; no line mentions data, server, AI, or recording; Hindi contains Devanagari.
  - `saysFine` cases: "yes, I am fine", "I'm not fine", "estoy bien", "no estoy bien", "ठीक हूँ", "ठीक नहीं हूँ", "wszystko w porządku", "nie czuję się dobrze"; English phrase accepted in other languages.
  - Check that a transcript with a help phrase is still reported by `saysHelp`.
  - _Requirements: 4.2, 5.2, 5.3, 5.4, 5.6, 12.1, 12.2, 12.3_

- [x] 5. Build the knock route
  - Create `app/api/household/[code]/knock/route.ts`: load the household (404), per-IP flood guard, hand-written validation of `fromName` (1 to 40) and `relation` (400 `{ error }`), cooldown check from stored events (429 with `retryAfterSec`), `addEvent("knock", { fromName, relation }, houseNow)`, return `houseState`.
  - No logging of the body, name, or endpoints.
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 9.1, 9.2, 9.3_

- [x] 6. Handle `knock_answered` and push notices
  - Add the `knock_answered` case to `app/api/household/[code]/events/route.ts`: find the pending knock, store `{ knockId, via }` with `via` defaulting to `button`, return `answered` true or false, and make no write and no push when nothing is pending.
  - Add `notifyKnockAnswered` to `lib/push.ts`: `claimAlert("knock_answered:<id>")`, gender-neutral title "{Elder} says they are fine", body with the local reply time; catch its errors in the route.
  - _Requirements: 6.1, 6.2, 6.3, 6.5, 6.6, 6.7, 6.8, 9.1, 11.5_

- [x] 7. Add the tunable timeout to the household PATCH
  - In `app/api/household/[code]/route.ts` accept `knockTimeoutMin` only when it is an integer from 5 to 60; otherwise return 400 `{ error }` before any write.
  - _Requirements: 8.2, 8.3_

- [x]* 8. Write route and store parity tests
  - `tests/store.test.ts` on the memory store: default timeout 15, update to 30, knock events round-trip, `claimAlert` once.
  - Route tests with the memory store: valid knock, bad bodies (empty, 41 characters, bad relation, non-JSON), second knock inside 5 minutes gives 429, knock allowed after a 5 minute clock skip, answer stored once, second answer gives `answered: false`, answer with nothing pending, PATCH with 4, 61, 15.5, "20", null gives 400 and values 5 and 60 give 200.
  - Concurrent double answer sends one push (one successful claim).
  - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 6.1, 6.5, 6.6, 8.2, 8.3, 8.6, 11.3, 11.5_

- [x] 9. Update the machine and the device
  - [x] 9.1 `Machine.tsx`: add `knocking`, `knockHint`, and the `iAmFine` label; `bigLabel` priority is listening, thinking, knocking, due, talk; add class `big-fine`; static cue under reduced motion.
    - _Requirements: 4.1, 4.2, 4.5, 4.7, 4.8, 12.4_
  - [x] 9.2 `Device.tsx`: derive `knocking` from `state.status.knock`; add the announcement effect with the `hs:knock:<code>:<id>` record (first line at once, repeat every 2 minutes, at most 3), the caption, and one quiet listening turn after each announcement.
    - _Requirements: 3.1, 3.3, 3.4, 3.7, 3.8, 3.9, 11.1, 11.2_
  - [x] 9.3 `Device.tsx`: add `answerKnock(via)`; change `onBig` so a knock takes priority; on a failed post say the offline line and keep the pending knock.
    - _Requirements: 4.3, 4.4, 4.6, 11.4_
  - [x] 9.4 `Device.tsx`: check `saysFine` in `converse` before chat when a knock is pending and no help phrase is present; leave other turns unchanged; keep the transcript in a local variable only.
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.7, 5.8_
  - [x] 9.5 `Device.tsx`: show the knock line on the wake overlay while asleep, and speak it after the greeting in `wake()`.
    - _Requirements: 3.5, 3.6_
  - [x] 9.6 Add the CSS for `.big-fine` and its reduced-motion variant in the device stylesheet; keep size, spacing, and contrast.
    - _Requirements: 4.8, 12.4_

- [x] 10. Build the dashboard card and rule sentence
  - [x] 10.1 Create `components/family/KnockCard.tsx`: sender name and relation shared with `LeaveMessage` through the existing localStorage entry; Knock button; status lines for waiting, offline machine, unanswered, answered with reply time and `via`, and expired; emergency note; plain error with the button kept enabled on network failure.
    - _Requirements: 1.1, 1.4, 1.5, 1.6, 1.7, 6.4, 6.7_
  - [x] 10.2 Add the cooldown countdown that disables the button and enables it without a reload when it reaches zero.
    - _Requirements: 2.4, 2.5_
  - [x] 10.3 Render `KnockCard` in `FamilyDashboard.tsx` after `TodayMeds`.
    - _Requirements: 1.4, 6.4_
  - [x] 10.4 Extend `RuleSentences.tsx` and `AlertRules.tsx` with the sentence "Alert me if a knock is not answered within [N] minutes", limited to 5 to 60, saved like the other rules.
    - _Requirements: 8.2, 8.4_

- [x] 11. Add the demo controls
  - Device `demo-panel`: button "Pretend I said I am fine" that posts `knock_answered` with `via: "voice"`, visible only in demo households while a knock is pending.
  - `demo-skip` route: accept `keepOnline` and record a heartbeat at the new household time; keep the 403 for non-demo households.
  - Dashboard demo banner: "Skip 20 minutes, machine stays online" button, visible while a knock is waiting or unanswered.
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6_

- [x] 12. Update the privacy steering and retention
  - Add `knock` and `knock_answered` rows, with a reason, to the event table in `.kiro/steering/privacy.md`.
  - Confirm the existing event cleanup covers both kinds and that no log line carries a name, body, or endpoint.
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.6_

- [ ] 13. Verify end to end
  - Run `npm test` and `npm run build`.
  - Walk the deployed demo with the Playwright MCP server: knock, spoken line within 20 seconds, answer by tap, reply time on the dashboard, second knock blocked with a countdown, 20 minute skip gives the "No answer to your knock" alert, answer by the demo control clears it, all four languages, and Web Push once per case when keys are set.
  - _Requirements: 1.4, 2.4, 3.1, 4.3, 6.2, 6.4, 7.1, 7.5, 7.6, 10.2, 10.3, 10.4, 10.6, 11.1_

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3"] },
    { "id": 2, "tasks": ["2.2", "4"] },
    { "id": 3, "tasks": ["2.3", "2.4", "5", "6", "7"] },
    { "id": 4, "tasks": ["8", "9.1", "10.1", "12"] },
    { "id": 5, "tasks": ["9.2", "9.3", "9.4", "9.5", "9.6", "10.2", "10.3", "10.4"] },
    { "id": 6, "tasks": ["11"] },
    { "id": 7, "tasks": ["13"] }
  ]
}
```

## Notes

- The shipped code uses text household ids and a `clock_offset_min` column that the steering data model does not list. This plan follows the shipped code.
- Hindi and Polish lines are drafts and need a native speaker's review before release.
- The privacy steering table is also missing the existing `chat`, `help`, and `wake` kinds. Adding them is outside this feature, but task 12 may add them in the same edit.
- Time zones do not affect any knock rule, because the rules compare instants.
