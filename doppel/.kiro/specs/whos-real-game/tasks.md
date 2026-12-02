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
  T10[10 Share preview] --> T11[11 Checkpoint]
```

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "4.1", "4.2", "8.1", "10.1", "10.5"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "4.3", "4.4", "7.1", "7.2", "7.3", "7.4", "8.2", "10.2", "10.4", "10.6"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "7.5", "8.3", "10.3"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "6.1", "6.2", "6.3", "8.4", "8.5", "8.6", "10.7"] },
    { "id": 4, "tasks": ["9.1", "9.2", "10.8"] },
    { "id": 5, "tasks": ["11"] }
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
  - [ ] 5.7 Fix: show `Fig. 7 · Heart, live room` in the room header and call `pulse("nerves", 500)` only when the new `RoomPublic` differs from the previous one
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
    - Status 2 Dec: the counters part is done in code (BeTheHuman no longer calls `updateStats` with friend counters); the simulated label on the reveal is not, so this stays open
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

- [ ] 10. Share preview image and app icon (Requirement 10)
  - [x] 10.1 Create `lib/share.ts` with no imports: export `ROOM_CODE_ALPHABET` (`ABCDEFGHJKMNPQRSTUVWXYZ23456789`), `cleanCode(raw: unknown): string | null` (uppercase, then exactly 5 characters from the alphabet, else null, never throws), `TITLE` ("Who's real?") and `LINE` ("One of these is your friend. One is their twin.")
    - _Requirements: 10.4, 10.6, 10.7, 10.9_
  - [ ] 10.2 Create `lib/share.test.ts` with example tests
    - Pin `TITLE` and `LINE`
    - Check `cleanCode("abcde")` returns `"ABCDE"`, and that empty, 4 character, 6 character, non-string and out-of-alphabet inputs (for example `I`, `O`, `0`, `1`, `bad!`) return null
    - Check that `ROOM_CODE_ALPHABET` equals the alphabet constant in `lib/server/rooms.ts`, read as source text with `node:fs` (do not import the server module, it starts with `import "server-only"`)
    - Import with the `.ts` extension so `npm test` runs it under strip-types
    - _Requirements: 10.4, 10.6, 10.7_
  - [ ] 10.3 Write a seeded property test in `lib/share.test.ts` for Property 7
    - **Property 7: Share preview is room-independent**
    - Use a hand-written seeded generator, no new dependency, over random strings including empty, long, lowercase, non-ASCII and out-of-alphabet characters
    - Check that `cleanCode` never throws, returns null or the uppercase 5 character code, and returns null for anything that is not 5 alphabet characters
    - Check that two inputs with the same `cleanCode` result give the same card text built from `TITLE`, `LINE` and that result
    - **Validates: Requirements 10.6, 10.7, 10.10, 10.11**
  - [x] 10.4 Create `app/(app)/r/[code]/opengraph-image.tsx`
    - Export `alt` as the static string `Who's real? One of these is your friend. One is their twin.`, `size` as `{ width: 1200, height: 630 }` and `contentType` as `"image/png"`
    - Default async function awaits `params` (a `Promise<{ code: string }>` in Next 16), calls `cleanCode`, and returns an `ImageResponse` from `next/og`
    - Declare `BG = "#0a0b0a"`, `TWIN = "#8ff5bd"` and `TEXT = "#e9e6da"` as literal constants at the top of the file
    - Layout: flex column, padding 80, title in `TEXT`, line in `TEXT` with "their twin" in a `TWIN` span, bottom row with the uppercased code in `TWIN` and `monospace`, left out when `cleanCode` returns null
    - Import only `next/og` and `@/lib/share`. No `lib/server/*`, no `fetch`, no `process.env`, no `notFound()`
    - Before writing, read the Next 16 docs in `node_modules/next/dist/docs/` for the metadata image file convention
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 10.15_
  - [x] 10.5 Create `app/icon.svg` with `xmlns` and `viewBox="0 0 32 32"`
    - `#0a0b0a` background rect, a "D" drawn as a path (no font) stroked in `#8ff5bd`, and the same path reused with `<use>` offset by 2.5 units at opacity 0.35
    - _Requirements: 10.13, 10.14, 10.15_
  - [ ] 10.6 Check `app/icon.svg` visually at 16 px and 32 px
    - Render the file at both sizes (for example in a scratch HTML page with Playwright) and view the screenshots
    - Adjust the path or offset in `app/icon.svg` until both D shapes read at 16 px
    - _Requirements: 10.13_
  - [ ] 10.7 Add source checks to `lib/share.test.ts`
    - Read `app/(app)/r/[code]/opengraph-image.tsx` as text: no import path containing `lib/server`, no `fetch`, no `process.env`, and all three hex constants present
    - Read `app/icon.svg` as text: well-formed XML (balanced tags, root `svg`, `xmlns` present), contains `#0a0b0a` and `#8ff5bd`, and a `<use>` or second path with `opacity` below 1
    - Check that the three hex values appear in no other file under `app/` and `components/`
    - _Requirements: 10.5, 10.9, 10.13, 10.15_
  - [ ] 10.8 Check the routes on a Vercel preview, not locally (`vercel deploy --yes`)
    - `GET /r/ABCDE/opengraph-image` returns 200 with `content-type: image/png` and a PNG header of 1200 by 630
    - The bytes for an existing room code and for a nonexistent code such as `ZZZZZ` are equal
    - `GET /r/bad!/opengraph-image` returns 200 and an image
    - The HTML head of `/r/ABCDE` has `og:image`, `og:image:alt`, `og:image:type`, `og:image:width`, `og:image:height`, and every page has a `rel="icon"` link with `type="image/svg+xml"` and `sizes="any"`
    - Fix any failure in `opengraph-image.tsx` or `app/icon.svg`
    - _Requirements: 10.1, 10.3, 10.7, 10.10, 10.11, 10.14_

- [ ] 11. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Task 10 adds `lib/share.ts`, `lib/share.test.ts`, `app/(app)/r/[code]/opengraph-image.tsx` and `app/icon.svg`. It touches no file used by tasks 1 to 9, except that 10.2 reads `lib/server/rooms.ts` as text.
- Tasks 10.2, 10.3 and 10.7 write to `lib/share.test.ts`, so they sit in different waves.
- Task 10.8 needs a preview deploy and runs in wave 4 with the final verification. Task 11 runs after every other task.
- Open issue 9 in `design.md` (the dark Share_Palette against the paper design system) needs a product decision and has no task.
- Open issues 7 and 8 in `design.md` need a product decision and have no task.
- No task changes a checkbox state. Every checkbox is unchecked until the work is done.
