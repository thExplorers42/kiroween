# Requirements Document

## Introduction

Who's real? is the reveal beat of Doppel and the honest likeness test. A host opens a room and shares a link. A friend opens the link and asks a question. The host and the host's twin each answer, hidden from the friend. The friend sees the two answers in shuffled order and guesses which one is human. The room keeps a fool count: the number of revealed rounds where the friend picked the twin.

The HEART organ is the set of routes under `app/api/rooms/**`, backed by Neon Postgres and polled every 1.5 s. The round rules live in `lib/game.ts` as a pure state machine. `lib/server/rooms.ts` is the persistence layer. A solo mode lets one person play against the seeded twin Mara, or against the simulated friend Theo, with no second person and no room.

These requirements describe the code as it exists, with one exception: where the code breaks a rule in `.kiro/steering/consent-and-labelling.md` or `.kiro/steering/product.md`, or falls short of a checkable criterion below, the requirement states the rule. Those gaps are listed as open issues at the end of `design.md`. Open issues that were fixed, or accepted on purpose, are noted in the requirement they touch (see the "Intentional limits" note after Requirement 11 and the palette note at the end of Requirement 10).

## Glossary

- **Room_API**: The route handlers under `app/api/rooms/**`.
- **Room_Store**: The functions in `lib/server/rooms.ts` and the tables in `lib/server/db.ts`.
- **Game_Engine**: The pure functions in `lib/game.ts` (`ask`, `answer`, `guess`, `roundStatus`, `toPublic`, `fooledCount`, `twinAnswerOk`).
- **Rate_Limiter**: The functions `limitRoomCreate` and `limitModel` in `lib/server/limit.ts`, with the numbers in `CAPS`.
- **Twin_Answerer**: The function `twinAnswerFor` in `lib/server/rooms.ts` that produces the twin's answer for a round.
- **Room_Page**: The client page `app/(app)/r/[code]/page.tsx`, in host view or friend view.
- **Play_Page**: The client page `app/(app)/play/page.tsx`, with the modes menu, `BeTheFriend` and `BeTheHuman`.
- **Guess_Card**: The component `components/Guess.tsx` that shows two answers and the reveal.
- **Host**: The person whose twin plays. The Host's browser holds a `hostToken` for the room in `doppel.rooms.v1`.
- **Friend**: Anyone who opens `/r/{code}` without a `hostToken` for that code.
- **Round**: One question, two answers and one guess. Its status is `waiting`, `guessing` or `revealed`, as in `RoundPublic`.
- **Open_Round**: A Round whose status is not `revealed`.
- **Fool_Count**: `RoomPublic.fooled`, the number of revealed Rounds where `guess` differs from `humanIndex`.
- **MAX_ROUNDS**: The constant 50 in `lib/game.ts`, the largest number of Rounds in one room.
- **Room_Code**: A 5 character code drawn from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- **Mara**: The seeded demo twin in `lib/seed.ts`.
- **Solo_Mode**: Either `BeTheFriend` (the user guesses between Mara and Mara's twin) or `BeTheHuman` (the user answers, and the simulated friend Theo guesses).
- **Twin_Label**: The organ label from `.kiro/steering/voice-and-tone.md` for the machine that wrote the twin answer: `Fig. 5 · Mouth, gpt-5.4-mini` when the model wrote it, `Fig. 5 · Mouth, offline, stitched from your phrases` when `lib/fallback.ts` did.
- **Share_Preview_Image**: The 1200 by 630 PNG that link unfurlers show for `/r/{code}`, produced by `app/(app)/r/[code]/opengraph-image.tsx` with `ImageResponse` from `next/og`.
- **Share_Palette**: The three fixed colours of the Share_Preview_Image and the App_Icon: background paper `#ece3cf`, ink (text) `#1f1b16`, twin accent (cyanotype) `#1d4e74`. They equal `--bg`, `--ink` and `--spirit` in `.kiro/steering/design-system.md`.
- **Join_API**: The route handler `app/api/rooms/[code]/join/route.ts` and the function `joinRoom` in `lib/server/rooms.ts`.
- **Guest_Name**: The name a Friend gives on the name step, stored in the `guest_name` column of the room row and returned as `RoomPublic.guest`.
- **LIMITS.examples**: The constant 24 in `lib/server/validate.ts`, the largest number of examples `sanitizeBrief` accepts in one `TwinBrief`.
- **App_Icon**: The favicon file `app/icon.svg`.
- **Preview_Alt**: The `alt` string exported by `opengraph-image.tsx`.

## Requirements

### Requirement 1: Create and share a room

**User Story:** As a host, I want to open a room and send one link, so that a friend can play without signing up.

#### Acceptance Criteria

1. WHEN the Host taps "Open a room" on the Play_Page, THE Play_Page SHALL build a `TwinBrief` with 20 retrieved examples from the Host's twin, or from Mara when the Host has no twin of their own, and post it to `POST /api/rooms`, where `LIMITS.examples` (24) is the ceiling and the Room_API answers a brief with more examples with status 400 and the error `examples_too_many`.
2. WHEN `POST /api/rooms` receives a valid body and the Rate_Limiter allows it, THE Room_API SHALL return status 201 with a `CreateRoomResponse` holding a Room_Code, a `hostToken` and `expiresAt` set 24 hours after creation.
3. THE Room_Store SHALL draw each Room_Code from the alphabet `ABCDEFGHJKMNPQRSTUVWXYZ23456789` and SHALL retry up to 8 times on a code collision.
4. IF 8 consecutive Room_Codes collide, THEN THE Room_Store SHALL answer with status 503 and the error `no_code_available`.
5. THE Room_Store SHALL store only the SHA-256 hash of the `hostToken`, computed over the prefix `doppel-host:` and the token.
6. WHEN the room is created, THE Play_Page SHALL save the `hostToken` under the Room_Code in `doppel.rooms.v1` and navigate to `/r/{code}`.
7. WHEN the Host view of the Room_Page has no Open_Round, THE Room_Page SHALL show the link `/r/{code}` and a "Share the link" button that uses the native share sheet when available and otherwise copies the link.
8. IF `CAPS.roomsPerHour` (6) rooms have been created from one hashed IP in the current hour, THEN THE Room_API SHALL answer `POST /api/rooms` with status 429 and the error `rate_limited`.
9. IF the Room_API answers `POST /api/rooms` with status 429, THEN THE Play_Page SHALL tell the Host that too many rooms were opened from this connection and that a retry works in an hour.
10. IF room creation fails for any other reason, THEN THE Play_Page SHALL tell the Host that a room could not be opened and that the solo games still work.
11. WHEN a room is created, THE Room_Store SHALL first delete every room whose `expires_at` has passed, together with its Rounds.
12. IF the body of `POST /api/rooms` is larger than 96,000 bytes, THEN THE Room_API SHALL answer with status 413.
13. WHEN the Host has no twin of their own and opens a room with Mara's brief, THE Room_Page and THE Play_Page SHALL save no text from that room, including the Host's typed answers, the questions, the twin answers and the Friend's name, as a sample in the Host's twin, as part of the profile, or as vectors in localStorage.

### Requirement 2: Ask a question

**User Story:** As a friend, I want to ask the host any question, so that I can test whether I know how they write.

#### Acceptance Criteria

1. WHEN a Friend opens `/r/{code}` for the first time in a browser session, THE Room_Page SHALL ask for a name of at most 40 characters before showing the question form.
2. WHEN the Friend has a name and the room has no Open_Round, THE Room_Page SHALL show a question field of at most 280 characters and up to 4 suggested questions drawn from `FRIEND_QUESTIONS`.
3. WHEN `POST /api/rooms/{code}/ask` receives an `asker` of 1 to 40 characters and a `question` of 1 to 280 characters, THE Game_Engine SHALL create Round `n` equal to the highest existing `n` plus 1, in status `waiting`.
4. IF the room has an Open_Round, THEN THE Game_Engine SHALL refuse a new question with the error `open_round` and THE Room_API SHALL answer with status 409.
5. IF the room already has MAX_ROUNDS Rounds, THEN THE Game_Engine SHALL refuse a new question with the error `too_many_rounds` and THE Room_API SHALL answer with status 409.
6. WHEN two ask requests arrive for the same room at the same time, THE Room_Store SHALL insert at most one Round, using a guarded insert that requires every earlier Round to have a guess.
7. WHEN a Round is created, THE Room_API SHALL answer with status 201 and the current `RoomPublic`.
8. IF the `asker` or `question` is missing, not a string, or longer than its limit, THEN THE Room_API SHALL answer with status 400.
9. IF the Room_Code does not match the 5 character alphabet, or no unexpired room has that code, THEN THE Room_API SHALL answer with status 404 and the error `room_not_found`.

### Requirement 3: Two hidden answers

**User Story:** As a host, I want my twin to answer without seeing my answer, so that the test is fair.

#### Acceptance Criteria

1. WHEN a Round is `waiting` and the Host view of the Room_Page is open, THE Room_Page SHALL show the question, an answer box of at most 500 characters, and a note that the twin sees only the length of the answer.
2. WHEN `POST /api/rooms/{code}/answer` receives `hostToken`, an integer `n` of at least 1 and a `text` of 1 to 500 characters, THE Room_Store SHALL compare the SHA-256 hash of the token with the stored hash using a constant-time comparison.
3. IF the `hostToken` does not match, THEN THE Room_API SHALL answer with status 403 and the error `not_host`.
4. IF the Round does not exist, THEN THE Room_API SHALL answer with status 404 and the error `no_round`.
5. IF the Round already has a human answer, THEN THE Room_API SHALL answer with status 409 and the error `already_answered`.
6. WHEN the transition is valid, THE Twin_Answerer SHALL call `generateDrafts` or `fallbackDrafts` with an input made of the stored brief, the question and a `lengthHint` of the form "about N words" (or "about 1 word"), where N is the word count of the human answer, SHALL include no substring of the human answer in that input beyond what the question or the brief already contain, and SHALL hand the human answer to no model call and no log line, using it only to count its words and to compare it with the twin answer under `twinAnswerOk`.
7. WHEN the model is not configured or `limitModel(req, 1)` is not ok, THE Twin_Answerer SHALL build the twin answer with the offline path in `lib/fallback.ts`.
8. IF the first twin answer is empty or matches the human answer after normalisation, THEN THE Twin_Answerer SHALL try, in order, one model retry with the steer "phrase it a different way" when the first answer came from the model, then the drafts from `fallbackDrafts`, then a perturbed answer, so that the stored twin answer always differs from the human answer under `twinAnswerOk`.
9. THE Game_Engine SHALL write the human answer, the twin answer and `humanIndex` in one step, with `humanIndex` set to 0 when the random value is below 0.5 and 1 otherwise.
10. THE Room_Store SHALL write the answers only when the Round still has no human answer, and SHALL answer with status 409 and the error `already_answered` when that guard fails.
11. WHILE a Round is `waiting`, THE Game_Engine SHALL leave `answers`, `humanIndex` and `guess` out of the public Round.
12. WHILE a Round is `guessing`, THE Game_Engine SHALL leave `humanIndex` and `guess` out of the public Round.
13. WHILE a Round is `guessing`, THE Game_Engine SHALL give `answers` in the stored shuffled order, where the human answer sits at index `humanIndex`.
14. THE Room_Page SHALL show the Twin_Label of the machine that wrote the twin answer on the revealed twin card, and SHALL show the offline Twin_Label when the twin answer came from `lib/fallback.ts`.

### Requirement 4: Guess and reveal

**User Story:** As a friend, I want to pick the human answer and see whether I was right, so that I find out how well the twin copies my friend.

#### Acceptance Criteria

1. WHILE a Round is `guessing`, THE Room_Page SHALL show the two answers as cards A and B in the friend view, each as a button that picks that card as the real host.
2. WHEN `POST /api/rooms/{code}/guess` receives an integer `n` of at least 1 and a `guess` of 0 or 1, THE Game_Engine SHALL set the guess on a `guessing` Round and move it to `revealed`.
3. IF `guess` is not exactly 0 or 1, THEN THE Room_API SHALL answer with status 400.
4. IF the Round is `waiting`, THEN THE Game_Engine SHALL refuse the guess with the error `not_guessing` and THE Room_API SHALL answer with status 409.
5. IF the Round already has a guess, THEN THE Game_Engine SHALL refuse the guess with the error `already_guessed`, THE Room_API SHALL answer with status 409, and THE Room_Store SHALL leave the stored guess unchanged.
6. WHEN a Round is `revealed`, THE Game_Engine SHALL include `humanIndex` and `guess` in the public Round.
7. THE Game_Engine SHALL compute Fool_Count as the number of revealed Rounds where `guess` differs from `humanIndex`.
8. WHEN a Round is revealed, THE Guess_Card SHALL mark the human card with the host's name and the twin card with the Twin_Label, and SHALL say which card was picked.
9. WHEN a Round is revealed, THE Room_Page SHALL show Fool_Count in the Scoreboard as `{fooled}/{revealed}` (`room.fooled` over the number of revealed Rounds), followed by a caption that reads "times your friend picked the twin" in the Host view and "times the twin fooled you" in the Friend view.
   - Host line below the count: "They can still tell you apart ({told} of {revealed})." when `told >= fooled`, otherwise "Your twin is winning. It is more you than you are, to them.", where `told` is `{revealed} - {fooled}`.
   - Friend line below the count: "You found the real {hostName} {told} of {revealed} times." when `told >= fooled`, otherwise "You trust the twin more than {hostName}."
10. THE Room_Page SHALL show a footer on every room view that says the twin's answers are written by an AI from the host's past messages and that the room deletes itself, with the time left.
11. WHEN the Host view first sees a revealed Round, THE Room_Page SHALL add 1 to `friendGuesses` in the replacement stats, and add 1 to `friendPickedTwin` when the guess pointed at the twin, counting each Round once per browser through `doppel.counted.v1`.
12. WHILE the Host is Mara, THE Room_Page SHALL leave the replacement stats unchanged.

### Requirement 5: Live updates by polling

**User Story:** As a player on a phone, I want the room to update without a refresh, so that I see the other side's move quickly.

#### Acceptance Criteria

1. WHILE the Room_Page is mounted and the room is not gone, THE Room_Page SHALL request `GET /api/rooms/{code}` once at mount and then every 1500 ms.
2. WHILE `document.visibilityState` is not `visible`, THE Room_Page SHALL skip the poll requests.
3. WHEN the Room_Page unmounts, THE Room_Page SHALL clear the timer and abort any request in flight.
4. WHEN a poll succeeds, THE Room_Page SHALL replace its room state with the response and clear any reconnecting indicator.
5. IF a poll fails with a network or server error other than 404, THEN THE Room_Page SHALL show "reconnecting" and keep polling.
6. WHILE the Room_Page is shown, THE Room_Page SHALL show the label `Fig. 7 · Heart, live room` in the room header next to the live or reconnecting indicator.
7. THE Room_API SHALL answer every room response with `cache-control: no-store`.
8. IF the database is unreachable, THEN THE Room_API SHALL answer room routes with status 503 and the error `db_unavailable`.
9. WHEN a poll succeeds and its `RoomPublic` differs by JSON equality (`JSON.stringify`) from the previous `RoomPublic`, THE Room_Page SHALL fire `pulse("nerves", 500)`, and WHEN a poll succeeds with an identical `RoomPublic`, THE Room_Page SHALL leave the Heart callout unpulsed.

### Requirement 6: Expiry and delete

**User Story:** As a host, I want my room gone when I'm done, so that my twin's brief does not stay on a server.

#### Acceptance Criteria

1. THE Room_Store SHALL set `expires_at` to 24 hours after creation and SHALL filter every room read by `expires_at > now()`.
2. WHEN the Host confirms "Yes, delete everything in it", THE Room_Page SHALL send `DELETE /api/rooms/{code}` with the `hostToken`, remove the code from `doppel.rooms.v1`, and show the gone screen even when the request fails.
3. WHEN `DELETE /api/rooms/{code}` receives a matching `hostToken`, THE Room_Store SHALL delete the room row, and THE database SHALL delete the Rounds of that room through `ON DELETE CASCADE`.
4. IF the `hostToken` of a delete request does not match, THEN THE Room_API SHALL answer with status 403 and the error `not_host`.
5. IF the room does not exist, THEN THE Room_API SHALL answer a delete request with status 404.
6. WHEN a poll returns 404, THE Room_Page SHALL remove the code from `doppel.rooms.v1` and show a screen that says the room is gone, that rooms delete themselves after 24 hours or when the Host deletes them, and a link to `/play`.
7. THE Room_Page SHALL state the time left before deletion in the footer, as "within the hour" or "in N hours".
8. WHEN the user runs "Delete everything", THE `wipeAll` function SHALL call `DELETE /api/rooms/{code}` for every code in `doppel.rooms.v1` before it removes the local keys.

### Requirement 7: Solo play without a room

**User Story:** As a judge alone at a laptop, I want to play the game without a friend, so that I can see the reveal in under a minute.

#### Acceptance Criteria

1. WHEN the user picks "Spot the real Mara", THE Play_Page SHALL run `BeTheFriend` with the rounds of `SOLO_ROUNDS` that are not `LANDING_ROUND`, where Mara's human answer comes from the seed and the twin answer comes from `draft()` with `count: 1` and a `lengthHint` equal to the word count of the human answer.
2. WHEN `BeTheFriend` builds a pair, THE Play_Page SHALL pick `humanIndex` with `pickHumanIndex(Math.random)` and SHALL replace a twin answer that fails `twinAnswerOk` with the same text plus " tbh".
3. WHEN `BeTheFriend` shows a question, THE Play_Page SHALL start the twin answer for the following question in the background.
4. WHEN the user picks an answer in `BeTheFriend`, THE Play_Page SHALL reveal both cards, add 1 to `soloRounds` in the stats, and add 1 to `soloFooled` when the pick was the twin.
5. WHEN the user has played at least 3 rounds in one `BeTheFriend` session, THE Play_Page SHALL show a record of times fooled, played and the percentage.
6. WHERE the user has a twin of their own, THE Play_Page SHALL offer `BeTheHuman`, in which the simulated friend Theo asks a question from `FRIEND_QUESTIONS`, the user answers, and the twin answers with a length hint.
7. WHEN the user submits an answer in `BeTheHuman`, THE Play_Page SHALL choose Theo's pick from the likeness of each answer plus a random offset between -8 and 8, and SHALL label the reveal as a simulated pick.
8. WHERE the user has no twin of their own, THE Play_Page SHALL disable `BeTheHuman` and link to `/consent`.
9. THE Play_Page SHALL keep solo round state in memory only, and SHALL keep only the counters `soloRounds` and `soloFooled` in the local stats.
10. WHEN the model is offline during a solo round, THE Play_Page SHALL show the offline Twin_Label on the revealed twin card.
11. THE Play_Page SHALL leave `friendGuesses` and `friendPickedTwin` unchanged for picks made by the simulated friend Theo.

### Requirement 8: State machine invariants

**User Story:** As a maintainer, I want the round rules in one pure module, so that server and browser agree and tests need no network.

#### Acceptance Criteria

1. THE Game_Engine SHALL derive Round status from its fields: `revealed` when `guess` and `humanIndex` are set, `guessing` when both answers are set, and `waiting` otherwise.
2. FOR ALL sequences of valid `ask`, `answer` and `guess` calls, THE Game_Engine SHALL keep at most one Open_Round, and SHALL keep Round numbers strictly increasing from 1.
3. FOR ALL inputs, THE Game_Engine SHALL return `{ ok: false, error }` for an illegal move and SHALL leave its input Round unchanged.
4. FOR ALL pairs of human and twin text, `twinAnswerOk` SHALL return false when the two texts are equal after lowercasing, NFKC normalisation and removal of punctuation, and SHALL return false when the twin text is blank.
5. FOR ALL rooms, `toPublic` SHALL list Rounds in ascending `n` and SHALL leave a human answer out of the JSON output while the Round is `waiting`.
6. THE Game_Engine SHALL map errors to status codes as `no_round` 404, `not_host` 403, `bad_guess` 400, and every other error 409.
7. THE Game_Engine SHALL take the random function as a parameter, so that tests can fix `humanIndex`.

### Requirement 9: Privacy and logging for rooms

**User Story:** As a host, I want the room to keep as little as it can for as short a time as it can, so that playing with a friend is safe.

#### Acceptance Criteria

1. THE Room_Store SHALL keep a room's brief, questions and answers only until `expires_at` or until the Host deletes the room.
2. THE Rate_Limiter SHALL key limits by a SHA-256 hash of the client IP and SHALL never store the raw IP.
3. THE Rate_Limiter SHALL salt the hashed IP with the current UTC date, so that a stored key cannot be linked across days.
4. IF the Rate_Limiter cannot reach the database, THEN THE Rate_Limiter SHALL apply the in-memory limits `CAPS.memPerMinute` (10) and `CAPS.memPerDay` (100) per instance.
5. WHEN a Room_API handler fails with an unexpected error, THE Room_API SHALL log only the route name, the error name and the status, and SHALL leave the error message out of the log.
6. THE Room_API SHALL log none of the questions, answers, briefs, `hostToken` values or raw IPs.
7. THE request body and headers that `lib/server/ai.ts` builds for every model call SHALL carry no `user` field, no IP, no `ipHash`, no Room_Code and no Guest_Name, the headers SHALL be only `content-type` and `api-key`, and the Host's name SHALL reach the model only as the twin's name inside the stored brief.
8. THE Room_API SHALL ignore any request field named `audio` or `voice`, reading only the named fields of each route and answering as if the field were absent, with no error.

### Requirement 10: Share preview

**User Story:** As a host, I want the link I send to show a clear preview card and the app to have its own icon, so that my friend knows what the link is before opening it, and the preview tells them nothing about my room.

#### Acceptance Criteria

1. THE file `app/(app)/r/[code]/opengraph-image.tsx` SHALL export `alt`, `size` with the value `{ width: 1200, height: 630 }`, `contentType` with the value `"image/png"`, and a default function that returns an `ImageResponse` imported from `next/og`.
2. WHEN the default function is called, THE Share_Preview_Image SHALL await `params`, which Next 16 passes as a `Promise<{ code: string }>`, before reading `code`.
3. WHEN a page under `/r/{code}` is rendered, THE Next.js framework SHALL emit the `og:image`, `og:image:alt`, `og:image:type`, `og:image:width` and `og:image:height` tags for the Share_Preview_Image, and THE Room_Page SHALL declare none of these tags by hand, so that no file under `app/(app)/r/` contains the substring `og:` or an `openGraph` export (the check is scoped to that folder, because `app/layout.tsx` carries site-level `openGraph` metadata on purpose).
4. THE Share_Preview_Image SHALL show the title "Who's real?", the line "One of these is your friend. One is their twin." and the Room_Code, with the Room_Code set in a monospace face, and SHALL set the words "their twin" and the Room_Code in the twin accent `#1d4e74`.
5. THE Share_Preview_Image SHALL use the Share_Palette: background paper `#ece3cf`, ink (text) `#1f1b16`, and the twin accent (cyanotype) `#1d4e74` for the twin element, each written as a literal hex value in the file.
6. WHEN the `code`, after conversion to uppercase, is a string of exactly 5 characters that all belong to the Room_Code alphabet, THE Share_Preview_Image SHALL show that uppercased code, so that the code "abcde" is shown as "ABCDE".
7. IF the `code`, after conversion to uppercase, is not a string of exactly 5 characters from the Room_Code alphabet, THEN THE Share_Preview_Image SHALL render the same card with the title and the line but without the Room_Code line, and SHALL answer with status 200.
8. THE Preview_Alt SHALL be the static string "Who's real? One of these is your friend. One is their twin." for every `code`, because a static `alt` export cannot hold a per-code value.
9. THE file `opengraph-image.tsx` SHALL import nothing from `lib/server/*`, SHALL make no database query and SHALL make no `fetch` call.
10. FOR ALL room states, namely open, expired, deleted and nonexistent, THE Share_Preview_Image SHALL produce the same output for the same `code`.
11. THE Share_Preview_Image SHALL contain no host name, brief, question, answer, Fool_Count or any other text read from a room or from the request.
12. THE Share_Preview_Image SHALL present the twin as a twin and SHALL NOT present it as a person, through the line "One of these is your friend. One is their twin.", so that the card stays a link preview and not a twin output.
13. THE file `app/icon.svg` SHALL be a valid SVG that shows a letter "D" in ink `#1f1b16` on a paper `#ece3cf` background (a `rect` with `rx` 4), with a second "D" in the twin colour `#1d4e74` drawn offset from the first by x 2.5 and y -1 at opacity 0.45.
14. WHEN any page is rendered, THE Next.js framework SHALL emit a `<link rel="icon">` tag for the App_Icon with `sizes="any"` and type `image/svg+xml`.
15. THE Share_Palette values SHALL equal `--bg` (`#ece3cf`), `--ink` (`#1f1b16`) and `--spirit` (`#1d4e74`) of `.kiro/steering/design-system.md`, and THE Share_Preview_Image and the App_Icon SHALL write them as inline hex values because `ImageResponse` and a standalone SVG cannot read the CSS variables in `app/globals.css`.

**Palette note:** The Share_Palette now matches the design system, so there is no exception to the design system and no open issue about it. The hex values are inlined only because the two files cannot read CSS variables.

### Requirement 11: Join a room

**User Story:** As a host, I want to see that a friend has opened my link, so that I know someone is about to ask a question.

#### Acceptance Criteria

1. WHEN `POST /api/rooms/{code}/join` receives a JSON body with a `name` of 1 to 40 characters after trimming for an unexpired room, THE Join_API SHALL store the name as the Guest_Name in the `guest_name` column of that room row and answer with status 200 and a `RoomPublic` whose `guest` equals the trimmed name.
2. IF the `name` is missing, is not a string, is blank after trimming, or is longer than 40 characters, or the body is not a JSON object, THEN THE Join_API SHALL answer with status 400.
3. IF the Room_Code does not match the 5 character alphabet, or no unexpired room has that code, THEN THE Join_API SHALL answer with status 404 and the error `room_not_found`.
4. IF the body of the join request is larger than 2,000 bytes, THEN THE Join_API SHALL answer with status 413.
5. IF the database is unreachable, THEN THE Join_API SHALL answer with status 503 and the error `db_unavailable`.
6. WHEN a second join request arrives for the same room, THE Join_API SHALL overwrite the Guest_Name with the later name (last writer wins).
7. THE Join_API SHALL leave every Round, every answer, every guess and Fool_Count unchanged.
8. THE Room_Store SHALL keep the Guest_Name only in the room row, so that it is removed with the room on expiry (Requirement 6.1), on host delete (Requirement 6.3) and under the retention rule in Requirement 9.1.
9. WHEN the Friend taps "Join the room" on the name step of the Room_Page, THE Room_Page SHALL call `rooms.join(code, name)` once with the trimmed name and replace its room state with the response.
10. IF the join call fails, THEN THE Room_Page SHALL show the question form as if the join had succeeded, because presence is optional and a failed join does not block asking.
11. WHILE the Host view has a Guest_Name, THE Room_Page SHALL show "{guest} is in your room." as the title while no Round is revealed, "{guest} joined" as the label while there is no Round and no Open_Round, and "{guest lowercased} is thinking of a question" as the whisper while there is no Open_Round.
12. WHILE the Host view has no Guest_Name, THE Room_Page SHALL show "Your room is open." as the title while no Round is revealed, "Send this link to a friend" as the label while there is no Round and no Open_Round, and "waiting for someone to open the link" as the whisper while there is no Open_Round.
13. THE Join_API SHALL apply no per-IP limit.

**Intentional limits:** `ask`, `guess`, `join` and `GET /api/rooms/{code}` have no per-IP limit on purpose. `MAX_ROUNDS` (50) and the 24 hour expiry bound the storage of each room, and these routes call no model. Only `POST /api/rooms` (`limitRoomCreate`) and the model call in `answer` (`limitModel(req, 1)`) are limited. This records open issue 7 as intentional.
