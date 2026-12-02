# Implementation Plan

## Overview

The code for Who's real? already exists. Tasks marked "Verify" check that the code meets the requirements and add the tests that are missing. Tasks marked "Fix" close the open issues at the end of `design.md`. Change `lib/types.ts` first when a task touches a shared shape, then both sides.

## Task Dependency Graph

```mermaid
graph TD
  T1[1 State machine] --> T2[2 Persistence]
  T2 --> T3[3 Routes]
  T3 --> T5[5 Room page]
  T3 --> T6[6 Room creation and wipe]
  T1 --> T7[7 Solo play]
  T4[4 Limits and privacy] --> T3
  T8[8 Twin label] --> T9[9 Final verification]
  T5 --> T9
  T6 --> T9
  T7 --> T9
```

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "4.1", "4.2", "8.1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "4.3", "4.4", "7.1", "7.2", "7.3", "7.4", "8.2"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "7.5", "8.3"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "6.1", "6.2", "6.3", "8.4", "8.5", "8.6"] },
    { "id": 4, "tasks": ["9.1", "9.2"] }
  ]
}
```

Task 8 changes `lib/types.ts`, `lib/server/db.ts`, `lib/server/rooms.ts` and `components/Guess.tsx`. Do 8.1 before 8.2 to 8.6, and finish tasks 2, 3 and 7 first so the label work does not conflict with the checks.

## Tasks

- [ ] 1. Round state machine in `lib/game.ts`
  - [ ] 1.1 Verify `roundStatus`, `ask`, `answer`, `guess`, `pickHumanIndex` and `roundToPublic` against the rules in the design, including the order of error checks
    - Compare each branch with `lib/game.test.ts`
    - _Requirements: 2.3, 2.4, 2.5, 3.3, 3.4, 3.5, 3.9, 4.2, 4.3, 4.4, 4.5, 8.1, 8.7_
  - [ ] 1.2 Verify public projection: `toPublic` hides answers while `waiting`, hides `humanIndex` and `guess` while `guessing`, orders by `n`, and counts `fooled`
    - _Requirements: 3.11, 3.12, 3.13, 4.6, 4.7, 8.5_
  - [ ] 1.3 Verify `twinAnswerOk` and `normAnswer` for blank text, case, punctuation, NFKC forms and emoji
    - _Requirements: 3.8, 8.4_
  - [ ] 1.4 Add a test that `errorStatus` returns 404, 403, 400 and 409 for all ten `GameError` values
    - _Requirements: 8.6_
  - [ ] 1.5 Write a seeded property test in `lib/game.test.ts` over random sequences of `ask`, `answer` and `guess`
    - Check at most one Open_Round, strictly increasing `n`, input Rounds unchanged after a failed move
    - Use a hand-written seeded generator, no new dependency
    - _Requirements: 8.2, 8.3_
  - [ ] 1.6 Write a property test for `twinAnswerOk` over generated strings and a test that a `waiting` Round's JSON contains neither answer
    - _Requirements: 3.11, 8.4, 8.5_

- [ ] 2. Database and room persistence
  - [ ] 2.1 Verify the `rooms`, `rounds` and `hits` DDL in `lib/server/db.ts`, the cascade on `rounds.code`, and the `expires_at > now()` filter in `loadRoom`
    - _Requirements: 6.1, 6.3, 9.1_
  - [ ] 2.2 Verify `createRoom`: expired-room purge, 24 hour expiry, `base64url` token, 8 code retries, `no_code_available`, and the hash of `doppel-host:` plus token
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.11, 6.1_
  - [ ] 2.3 Verify `askRound`: `game.ask` result mapped to an `HttpError`, the `HAVING` guard, and the `23505` mapping to `open_round`
    - _Requirements: 2.3, 2.4, 2.5, 2.6, 2.7, 2.9_
  - [ ] 2.4 Verify `answerRound`: constant-time token check, pre-check before the model call, guarded `UPDATE ... WHERE human_answer IS NULL`
    - _Requirements: 3.2, 3.3, 3.4, 3.5, 3.10_
  - [ ] 2.5 Verify `twinAnswerFor`: only a word-count hint reaches the model, the retry and fallback chain, and the offline path
    - _Requirements: 3.6, 3.7, 3.8_
  - [ ] 2.6 Verify `guessRound`: guarded `UPDATE ... WHERE guess IS NULL` and the `already_guessed` mapping
    - _Requirements: 4.2, 4.5_
  - [ ] 2.7 Verify `deleteRoom`: 404 for a missing room, 403 for a bad token, cascade delete
    - _Requirements: 6.3, 6.4, 6.5_
  - [ ] 2.8 Move `normCode` and `tokenMatches` into a pure module, or export them, and write tests for bad codes, short tokens and wrong tokens
    - _Requirements: 2.9, 3.2_

- [ ] 3. Route handlers in `app/api/rooms/**`
  - [ ] 3.1 Verify `POST /api/rooms`: 96,000 byte cap, `sanitizeBrief`, `limitRoomCreate`, 201, 429 `rate_limited`
    - _Requirements: 1.2, 1.8, 1.12_
  - [ ] 3.2 Verify `GET /api/rooms/[code]` and `DELETE /api/rooms/[code]` status codes
    - _Requirements: 5.8, 6.3, 6.4, 6.5_
  - [ ] 3.3 Verify `ask` route field limits (1 to 40 and 1 to 280), 201 on success, and 400 on a missing or too long field
    - _Requirements: 2.7, 2.8_
  - [ ] 3.4 Verify `answer` route validation (`hostToken`, integer `n`, `text` 1 to 500) and the `offline` decision from `modelConfigured` and `limitModel(req, 1)`
    - _Requirements: 3.2, 3.7_
  - [ ] 3.5 Verify `guess` route validation for `n` and `guess`
    - _Requirements: 4.2, 4.3_
  - [ ] 3.6 Verify `no-store` on every room response and the 503 `db_unavailable` mapping
    - _Requirements: 5.7, 5.8_

- [ ] 4. Limits and privacy
  - [ ] 4.1 Verify `limitRoomCreate` uses `CAPS.roomsPerHour` over a 3600 s window keyed by the IP hash, and the in-memory fallback uses `CAPS.memPerMinute` and `CAPS.memPerDay` for model limits
    - _Requirements: 1.8, 9.2, 9.4_
  - [ ] 4.2 Verify no route stores or logs questions, answers, briefs, tokens or raw IPs, and that no field carries audio or a voice
    - _Requirements: 9.1, 9.6, 9.7_
  - [ ] 4.3 Fix: change `ipHash` in `lib/server/http.ts` to include the UTC date in the hashed string, and add a test that two dates give two hashes
    - _Requirements: 9.2, 9.3_
  - [ ] 4.4 Fix: change `handle` in `lib/server/http.ts` to log the route name, `err.name` and the status only
    - _Requirements: 9.5, 9.6_

- [ ] 5. Room page in `app/(app)/r/[code]/page.tsx`
  - [ ] 5.1 Verify polling: request at mount, `POLL_MS` 1500, skip while hidden, clear and abort on unmount, "reconnecting" on non-404 errors
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [ ] 5.2 Verify the gone screen: `forgetRoom` on 404, the copy about 24 hours, and the link to `/play`
    - _Requirements: 6.6_
  - [ ] 5.3 Verify the host view: share link and native share, answer box with a 500 character limit and the length-only note, shuffled cards while `guessing`, last revealed round, two-step delete that shows the gone screen even when the request fails
    - _Requirements: 1.7, 3.1, 6.2_
  - [ ] 5.4 Verify the friend view: name step, ask form with 280 characters and 4 suggestions, typing state, guess buttons on cards A and B
    - _Requirements: 2.1, 2.2, 4.1_
  - [ ] 5.5 Verify the scoreboard wording for host and friend, the AI footer, and the time left
    - _Requirements: 4.9, 4.10, 6.7_
  - [ ] 5.6 Verify replacement stats: each revealed round counted once through `doppel.counted.v1`, Mara rooms skipped
    - _Requirements: 4.11, 4.12_
  - [ ] 5.7 Fix: show `ORGAN: NERVES (LIVE ROOM)` in the room header and call `pulse("nerves", 500)` only when the new `RoomPublic` differs from the previous one
    - _Requirements: 5.6_

- [ ] 6. Room creation and wipe
  - [ ] 6.1 Verify `Menu.open` in `app/(app)/play/page.tsx`: `briefWithMemory` with 20 examples, Mara fallback, `saveRoom`, navigation
    - _Requirements: 1.1, 1.6_
  - [ ] 6.2 Verify the 429 message and the generic failure message that points to the solo games
    - _Requirements: 1.9, 1.10_
  - [ ] 6.3 Verify `wipeAll` in `lib/store.ts` deletes every hosted room on the server before it clears local keys
    - _Requirements: 6.8_

- [ ] 7. Solo play
  - [ ] 7.1 Verify `BeTheFriend`: rounds from `SOLO_ROUNDS` without `LANDING_ROUND`, `draft()` with `count: 1` and a length hint, `pickHumanIndex`, the " tbh" repair, prefetch of the next round
    - _Requirements: 7.1, 7.2, 7.3_
  - [ ] 7.2 Verify `BeTheFriend` stats and record: `soloRounds` and `soloFooled`, record shown from the third round
    - _Requirements: 7.4, 7.5_
  - [ ] 7.3 Verify `BeTheHuman`: offered only with a twin of the user's own, disabled with a link to `/consent` otherwise, Theo's pick from `likeness` plus an offset in [-8, 8)
    - _Requirements: 7.6, 7.7, 7.8_
  - [ ] 7.4 Verify solo state is in memory and only `soloRounds` and `soloFooled` persist
    - _Requirements: 7.9_
  - [ ] 7.5 Fix: label Theo's pick as simulated on the reveal and stop updating `friendGuesses` and `friendPickedTwin` from `BeTheHuman`
    - _Requirements: 7.7, 7.11_

- [ ] 8. Twin label on the reveal
  - [ ] 8.1 Add optional `twinMode?: "model" | "offline"` to `RoundPublic` in `lib/types.ts`
    - _Requirements: 3.14, 4.8_
  - [ ] 8.2 Add `twin_mode text` to `rounds` with `ALTER TABLE rounds ADD COLUMN IF NOT EXISTS twin_mode text` in the `DDL` list of `lib/server/db.ts`
    - _Requirements: 3.14_
  - [ ] 8.3 Make `twinAnswerFor` return `{ text, mode }`, store the mode in `answerRound`, and expose it from `roundToPublic` only when the round is `revealed`
    - _Requirements: 3.14, 4.6_
  - [ ] 8.4 Change `components/Guess.tsx` so the twin stamp shows the Twin_Label from `twinMode`, and pass it from the room page
    - _Requirements: 3.14, 4.8_
  - [ ] 8.5 Keep the `mode` from `draft()` in `BeTheFriend` and `BeTheHuman` and pass the matching Twin_Label to `Guess`
    - _Requirements: 7.10_
  - [ ] 8.6 Add tests: `roundToPublic` leaves `twinMode` out until `revealed`, and includes it after
    - _Requirements: 3.14, 4.6_

- [ ] 9. Final verification
  - [ ] 9.1 Run `npm test`, `npm run typecheck` and `npm run fixtures`, and confirm there is no fixture diff
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_
  - [ ] 9.2 With the `doppel-qa` agent on a Vercel preview at 390 px: one hosted round across two tabs, one `BeTheFriend` round, one `BeTheHuman` round, delete, and the gone screen
    - _Requirements: 1.7, 5.1, 6.2, 6.6, 7.1, 7.6_

## Notes

- Open issues 7 and 8 in `design.md` need a product decision and have no task.
- No task changes a checkbox state. Every checkbox is unchecked until the work is done.
