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
  T1 --> T58[5.8 roomChanged helper]
  T58 --> T510[5.10 Pulse wiring]
  T5 --> T510
  T29[2.9 twinPromptInput] --> T210[2.10 Wire twinAnswerFor]
  T83[8.3 twinAnswerFor returns mode] --> T210
  T8[8 Twin label] --> T9[9 Final verification]
  T5 --> T9
  T510 --> T9
  T6 --> T9
  T7 --> T9
  T12[12 Join route] --> T126[12.6 Reload gap comment]
  T510 --> T126
  T126 --> T9
  T10[10 Share preview] --> T109[10.9 No og: in r folder]
  T109 --> T9
  T9 --> T11[11 Checkpoint]
  T10 --> T11
  T12 --> T11
```

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "4.1", "4.2", "4.5", "6.4", "8.1", "10.1", "10.5", "12.1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8", "2.9", "4.3", "4.6", "7.1", "7.2", "7.3", "7.4", "8.2", "10.2", "10.4", "10.6"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "4.4", "5.8", "7.5", "8.3", "10.3", "12.2", "12.3"] },
    { "id": 3, "tasks": ["2.10", "5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "5.9", "6.1", "6.2", "6.3", "8.5", "8.6", "10.7", "12.4", "12.5"] },
    { "id": 4, "tasks": ["8.4"] },
    { "id": 5, "tasks": ["5.10"] },
    { "id": 6, "tasks": ["12.6"] },
    { "id": 7, "tasks": ["10.9"] },
    { "id": 8, "tasks": ["9.1", "9.2", "9.3", "10.8"] },
    { "id": 9, "tasks": ["11"] }
  ]
}
```

Task 8 changes `lib/types.ts`, `lib/server/db.ts`, `lib/server/rooms.ts`, `components/Guess.tsx` and the room page. Do 8.1 before 8.2 to 8.6, and finish tasks 2, 3 and 7 first so the label work does not conflict with the checks. Task 2.10 and task 8.3 both change `twinAnswerFor`, so 2.10 runs after 8.3. Tasks 5.7, 8.4, 5.10 and 12.6 all write `app/(app)/r/[code]/page.tsx`, so they sit in four separate waves.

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
  - [ ] 2.9 Add the pure function `twinPromptInput(brief, question, humanAnswer)` to `lib/game.ts` and test it in `lib/game.test.ts`
    - Return `{ brief, question, lengthHint }`, where `lengthHint` is "about N words" (or "about 1 word") and N is the whitespace-separated word count of `humanAnswer`
    - The function must not import `server-only` or anything from `lib/server/*`, so the test needs no network and no database
    - Unit test: a one-word answer gives exactly "about 1 word", a four-word answer gives "about 4 words"
    - Property test with the hand-written seeded generator over random briefs, questions and human answers, including answers that repeat a word already in the question or an example: the JSON of the returned value has no substring of the human answer of 4 or more characters that the brief or question did not already contain
    - **Property 9: The twin prompt input carries no human text**
    - **Validates: Requirements 3.6**
    - _Requirements: 3.6_
  - [ ] 2.10 Change `twinAnswerFor` in `lib/server/rooms.ts` to call `twinPromptInput` first and pass only its `brief`, `question` and `lengthHint` on to `generateDrafts` and `fallbackDrafts`
    - The human answer is used only inside `twinPromptInput` (to count words) and in the `twinAnswerOk` comparison, and reaches no model call and no log line
    - Keep the `{ text, mode }` return shape from 8.3 and the retry and fallback chain unchanged
    - _Requirements: 3.6, 3.8, 9.6_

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
    - _Requirements: 9.1, 9.6, 9.7, 9.8_
  - [ ] 4.3 Fix: change `ipHash` in `lib/server/http.ts` to include the UTC date in the hashed string, and add a test that two dates give two hashes
    - _Requirements: 9.2, 9.3_
  - [ ] 4.4 Fix: change `handle` in `lib/server/http.ts` to log the route name, `err.name` and the status only
    - _Requirements: 9.5, 9.6_
  - [ ] 4.5 Create `lib/server-privacy.test.ts`, a source check that no model call carries an identity
    - Read `lib/server/ai.ts` as text with `node:fs` (do not import it, it starts with `import "server-only"`)
    - Assert no `user:` key in a request body literal and that headers are only `content-type` and `api-key`
    - Assert the request-building functions (`chat`, `embed`, `speak`, `transcribe`) take no parameter named `ipHash`, `code`, `guest` or `hostName`
    - Record the caveat in a comment: this is a text tripwire and not a proof, and `brief.name` does reach the model through `draftSystem`, which Requirement 9.7 allows because the Host's name may reach the model only as the twin's name inside the stored brief
    - Assert that the set of `brief.*` fields read by the two prompt builders matches a pinned list, so a new name-shaped field fails the test
    - Import with the `.ts` extension so `npm test` picks the file up through `lib/*.test.ts`
    - _Requirements: 9.7_
  - [ ] 4.6 Add tests that request fields named `audio` and `voice` are ignored, in `lib/server/validate.test.ts`
    - Check that sanitizing a body with extra `audio` and `voice` keys gives the same result as the same body without them
    - Add a source check that no file under `app/api/rooms/` reads an identifier named `audio` or `voice`
    - The live request check (a real `POST /api/rooms/{code}/answer` with the extra fields) is part of task 9.3
    - _Requirements: 9.8_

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
    - _Requirements: 5.6, 5.9_
  - [ ] 5.8 Add the pure helper `roomChanged(prev, next)` to `lib/game.ts` and test it in `lib/game.test.ts`
    - Return true when `prev` is null or `JSON.stringify(prev) !== JSON.stringify(next)`, otherwise false
    - Unit test: `roomChanged(null, room)` is true, and two deep-equal rooms give false
    - Property test with the hand-written seeded generator: changing any one of `rounds`, `guest`, `fooled`, `expiresAt`, `hostName` or `code` gives true, and calling it twice on the same deep-equal pair gives false both times
    - **Property 8: Pulse fires only on a real change**
    - **Validates: Requirements 5.9**
    - _Requirements: 5.9_
  - [ ] 5.9 Verify the exact Scoreboard strings and add a source-text test in `lib/scoreboard-copy.test.ts`
    - Read `Scoreboard` in the room page and compare with the four templates: "They can still tell you apart ({told} of {revealed}).", "Your twin is winning. It is more you than you are, to them.", "You found the real {hostName} {told} of {revealed} times.", "You trust the twin more than {hostName}."
    - Check the count shows as `{fooled}/{revealed}` with the captions "times your friend picked the twin" (host) and "times the twin fooled you" (friend), and that `told` is `{revealed} - {fooled}` with the `told >= fooled` branch
    - The test reads `app/(app)/r/[code]/page.tsx` as text and asserts each literal fragment is present, with no import of the page
    - Leave task 5.5 unchanged
    - _Requirements: 4.9_
  - [ ] 5.10 Wire the room page to `roomChanged`: in `refresh`, keep the previous `RoomPublic` and call `pulse("nerves", 500)` only when `roomChanged(prev, next)` returns true
    - Replace the inline comparison from 5.7 with the helper from 5.8, and leave the `Fig. 7 · Heart, live room` label from 5.7 as is
    - _Requirements: 5.9_

- [ ] 6. Room creation and wipe
  - [ ] 6.1 Verify `Menu.open` in `app/(app)/play/page.tsx`: `briefWithMemory` with 20 examples, Mara fallback, `saveRoom`, navigation
    - _Requirements: 1.1, 1.6_
  - [ ] 6.2 Verify the 429 message and the generic failure message that points to the solo games
    - _Requirements: 1.9, 1.10_
  - [ ] 6.3 Verify `wipeAll` in `lib/store.ts` deletes every hosted room on the server before it clears local keys
    - _Requirements: 6.8_
  - [ ] 6.4 Verify that hosting as Mara saves no sample, and pin it with a source check in `lib/room-samples.test.ts`
    - Read `app/(app)/play/page.tsx` and `app/(app)/r/[code]/page.tsx` as text with `node:fs`
    - Assert neither file calls a `lib/store.ts` function that writes a twin, samples, examples or vectors (read `lib/store.ts` for the exact names, for example `saveTwin`), and that the only writes from the room page are `saveRoom`, `forgetRoom`, `doppel.counted.v1` and `updateStats`
    - Assert the room page's `updateStats` call for friend counters is guarded by the Mara host check
    - Record in the test comment that this closes design open issue 8
    - _Requirements: 1.13, 4.12_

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
    - `npm test` runs `lib/*.test.ts`, which already covers the new files `lib/server-privacy.test.ts`, `lib/scoreboard-copy.test.ts`, `lib/room-samples.test.ts` and `lib/share-meta.test.ts`; `lib/server/validate.test.ts` is outside that glob, so extend the `npm test` script in `package.json` to include `lib/server/*.test.ts` if it does not already
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_
  - [ ] 9.2 With the `doppel-qa` agent on a Vercel preview at 390 px: one hosted round across two tabs, one `BeTheFriend` round, one `BeTheHuman` round, delete, and the gone screen
    - _Requirements: 1.7, 5.1, 6.2, 6.6, 7.1, 7.6_
  - [ ] 9.3 With the `doppel-qa` agent on the same preview, check the join, label, pulse and field-ignoring behaviour added to the design
    - A Friend joins with a name, and the Host's title, label and whisper switch to the "{guest}" wording within one poll interval; before any join they show the "Your room is open." wording
    - The "Join the room" button stays disabled while the name is blank, so no blank join request is sent
    - The room header shows `Fig. 7 · Heart, live room`, the Heart callout pulses after the other side's move, and it stays still across identical polls
    - A `POST /api/rooms/{code}/answer` with extra `audio` and `voice` fields succeeds exactly as without them
    - Hosting as Mara leaves the Host's twin samples in localStorage unchanged
    - Leave task 9.2 unchanged
    - _Requirements: 1.13, 5.6, 5.9, 9.8, 11.1, 11.2, 11.9, 11.11, 11.12_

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
    - Declare `BG = "#ece3cf"` (paper), `TWIN = "#1d4e74"` (cyanotype) and `TEXT = "#1f1b16"` (ink) as literal constants at the top of the file
    - Layout: flex column, padding 80, title in `TEXT`, line in `TEXT` with "their twin" in a `TWIN` span, bottom row with the uppercased code in `TWIN` and `monospace`, left out when `cleanCode` returns null
    - Import only `next/og` and `@/lib/share`. No `lib/server/*`, no `fetch`, no `process.env`, no `notFound()`
    - Before writing, read the Next 16 docs in `node_modules/next/dist/docs/` for the metadata image file convention
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 10.15_
  - [x] 10.5 Create `app/icon.svg` with `xmlns` and `viewBox="0 0 32 32"`
    - A background `rect` with `rx="4"` filled `#ece3cf`, a "D" drawn as a path (no font) stroked in `#1f1b16`, and the same path reused with `<use>` in `#1d4e74`, offset by x 2.5 and y -1, at opacity 0.45, drawn first so it sits behind the ink D
    - _Requirements: 10.13, 10.14, 10.15_
  - [ ] 10.6 Check `app/icon.svg` visually at 16 px and 32 px
    - Render the file at both sizes (for example in a scratch HTML page with Playwright) and view the screenshots
    - Adjust the path or offset in `app/icon.svg` until both D shapes read at 16 px
    - _Requirements: 10.13_
  - [ ] 10.7 Add source checks to `lib/share.test.ts`
    - Read `app/(app)/r/[code]/opengraph-image.tsx` as text: no import path containing `lib/server`, no `fetch`, no `process.env`, and all three hex constants (`#ece3cf`, `#1f1b16`, `#1d4e74`) present
    - Read `app/icon.svg` as text: well-formed XML (balanced tags, root `svg`, `xmlns` present), a `rect` with `rx="4"`, contains `#ece3cf`, `#1f1b16` and `#1d4e74`, and a `<use>` or second path with `opacity` below 1 (the design value is 0.45)
    - Read `.kiro/steering/design-system.md` as text and check that the three hex values equal `--bg` (paper), `--ink` and `--spirit` there; the palette is no longer exclusive to these two files, so there is no check that the values appear nowhere else
    - _Requirements: 10.5, 10.9, 10.13, 10.15_
  - [ ] 10.8 Check the routes on a Vercel preview, not locally (`vercel deploy --yes`)
    - `GET /r/ABCDE/opengraph-image` returns 200 with `content-type: image/png` and a PNG header of 1200 by 630
    - The bytes for an existing room code and for a nonexistent code such as `ZZZZZ` are equal
    - `GET /r/bad!/opengraph-image` returns 200 and an image
    - The HTML head of `/r/ABCDE` has `og:image`, `og:image:alt`, `og:image:type`, `og:image:width`, `og:image:height`, and every page has a `rel="icon"` link with `type="image/svg+xml"` and `sizes="any"`
    - Fix any failure in `opengraph-image.tsx` or `app/icon.svg`
    - _Requirements: 10.1, 10.3, 10.7, 10.10, 10.14_
  - [ ] 10.9 Create `lib/share-meta.test.ts`, a source check that no file under `app/(app)/r/` declares share tags by hand
    - Walk `app/(app)/r/` with `node:fs`, read every file as text, and assert none contains the substring `og:` or an `openGraph` export
    - Scope the check to that folder only, because `app/layout.tsx` carries site-level `openGraph` metadata on purpose, and say so in a test comment
    - It needs no network, so it runs locally and before the preview check in 10.8
    - _Requirements: 10.3_

- [ ] 11. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 12. Join route (Requirement 11)
  - [ ] 12.1 Verify `POST /api/rooms/[code]/join`: 2,000 byte cap (413), `name` required and 1 to 40 characters after trim (400 for a missing, non-string, blank or too long name, or a body that is not a JSON object), 404 `room_not_found` for a bad or expired code, 503 `db_unavailable`, `no-store`, and no per-IP limit
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.13_
  - [ ] 12.2 Add name-limit tests to `lib/server/validate.test.ts` for `str(body.name, "name", 40, { required: true })`
    - A name of 1 to 40 characters passes through trimmed, a blank or all-whitespace name throws `HttpError(400, "name_required")`, a name over 40 characters throws `HttpError(400, "name_too_long")`, and a non-string throws `HttpError(400, "name_invalid")`
    - If `validate.ts` cannot be imported under strip-types, read the limits from the route source as text instead and say so in the test comment
    - _Requirements: 11.2_
  - [ ] 12.3 Verify `joinRoom` and storage: `normCode` and `loadRoom` run before any write, `UPDATE rooms SET guest_name` returns the full `RoomPublic` with `guest` set, a second join overwrites the first, no Round, answer, guess or `fooled` value changes, and the `guest_name` column is added with `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS guest_name text` and removed with the room on expiry and on host delete
    - Check that `RoomPublic.guest?: string` exists in `lib/types.ts`
    - _Requirements: 11.1, 11.6, 11.7, 11.8_
  - [ ] 12.4 Verify the client side: `rooms.join` in `lib/client.ts` is wrapped in `using("nerves", ...)`, and `FriendView` calls it once on "Join the room" with the trimmed name, replaces room state with the response, ignores a failed join, and keeps the button disabled while `name.trim()` is empty
    - _Requirements: 11.2, 11.9, 11.10_
  - [ ] 12.5 Verify the Host wording against the exact strings: with a guest, "{guest} is in your room.", "{guest} joined" and "{guest lowercased} is thinking of a question"; without one, "Your room is open.", "Send this link to a friend" and "waiting for someone to open the link"
    - _Requirements: 11.11, 11.12_
  - [ ] 12.6 Record the reload gap (design open issue 10) as accepted, with no behavior change
    - Add a short comment above the `useEffect` in `FriendView` that reads `doppel.friendName` from `sessionStorage`, saying that a reload sets `named` without a new join call, that the room already carries the Guest_Name from the first join, and that Requirement 11.9 binds the call only to the "Join the room" tap
    - Do not change the code path
    - _Requirements: 11.9_

## Notes

- Task 10 adds `lib/share.ts`, `lib/share.test.ts`, `lib/share-meta.test.ts`, `app/(app)/r/[code]/opengraph-image.tsx` and `app/icon.svg`. It touches no file used by tasks 1 to 9, except that 10.2 and 10.7 read `lib/server/rooms.ts` and `.kiro/steering/design-system.md` as text, and 10.9 reads every file under `app/(app)/r/`.
- Tasks 10.2, 10.3 and 10.7 write to `lib/share.test.ts`, so they sit in different waves.
- Task 10.8 needs a preview deploy and runs in wave 8 with the final verification. 10.9 runs locally in wave 7, before it.
- Task 11 is the checkpoint and runs last, in the final wave, whatever its number. Group 12 sits after it in the file only because task numbers stay stable. The checkpoint is listed in wave 9 after every task in group 12.
- Open issue 9 in `design.md` (the share card and icon palette) is closed: both assets now use the paper palette `#ece3cf`, `#1f1b16`, `#1d4e74`, and tasks 10.4, 10.5 and 10.7 describe that palette.
- Open issue 7 (no per-IP limit on ask, guess, join and GET) is intentional and has no task. Open issue 8 (hosting as Mara) is resolved in the design, and task 6.4 pins it with a test. Open issue 10 (reload skips the join call) is accepted, and task 12.6 only records it in a comment.
- Added after the amendment of `requirements.md` and `design.md`: 2.9 and 2.10 (`twinPromptInput`), 4.5 and 4.6 (privacy source check, `audio` and `voice` ignored), 5.8 (`roomChanged`), 5.9 (exact Scoreboard strings), 5.10 (pulse wiring), 6.4 (Mara saves no sample), 9.3 (QA for join, label, pulse and ignored fields), 10.9 (no `og:` or `openGraph` under `app/(app)/r/`), and the new group 12 with 12.1 to 12.6. The tests that task 9.1 runs include the new files under `lib/`.
- Edited text only: 10.4, 10.5 and 10.7 (old dark hex values replaced with the paper palette and the icon as built), and the `_Requirements:_` lines of 4.2 (adds 9.8 and 9.7) and 5.7 (adds 5.9).
- Wave moves: 4.4 moved from wave 1 to wave 2 so that 4.3 and 4.4 do not write `lib/server/http.ts` in the same wave, and 8.4 moved to its own wave 4 so it does not share the room page with 5.7.
- Tasks marked `*` do not appear in this plan. Every checkbox keeps its earlier state: 10.1, 10.4 and 10.5 are `[x]`, and every other task, including all new ones, is `[ ]`.
