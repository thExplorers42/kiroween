# Design Document

## Overview

Who's real? has three layers, and the design matches the code in the repository.

1. `lib/game.ts` is a pure state machine. It holds `RoundState` and `RoomState`, the moves `ask`, `answer` and `guess`, and the projection `toPublic` that hides what players must not see yet. It has no database and no fetch, so the same module runs on the server and in the browser.
2. `lib/server/rooms.ts` is persistence and orchestration over Neon (`lib/server/db.ts`). It loads rows, calls the Game_Engine, calls the MOUTH for the twin answer, and writes guarded updates.
3. `app/api/rooms/**` are thin route handlers. They validate bodies with `str` and `readJson`, apply `limitRoomCreate` and `limitModel`, and call `lib/server/rooms.ts`.

Clients poll. `app/(app)/r/[code]/page.tsx` holds the host and friend views. `app/(app)/play/page.tsx` holds the modes menu and the two solo modes. `components/Guess.tsx` draws the two answers and the reveal.

Requirement numbers below point to `requirements.md`.

## Architecture

### Sequence: one hosted round

```mermaid
sequenceDiagram
  participant H as Host browser (Room_Page host view)
  participant F as Friend browser (Room_Page friend view)
  participant API as app/api/rooms/**
  participant RS as lib/server/rooms.ts
  participant GE as lib/game.ts
  participant DB as Neon (rooms, rounds, hits)
  participant M as MOUTH (generateDrafts, fallbackDrafts)

  H->>API: POST /api/rooms { twin: TwinBrief }
  API->>API: sanitizeBrief, limitRoomCreate (6 per IP per hour)
  API->>RS: createRoom(twin)
  RS->>DB: DELETE expired rooms, INSERT room (hash of hostToken, expires in 24 h)
  RS-->>H: 201 { code, hostToken, expiresAt }
  H->>H: saveRoom(code, hostToken) in doppel.rooms.v1

  F->>API: POST /api/rooms/{code}/ask { asker, question }
  API->>RS: askRound
  RS->>GE: ask(rounds, asker, question, now)
  RS->>DB: guarded INSERT round (HAVING bool_and(guess IS NOT NULL))
  RS-->>F: 201 RoomPublic (round waiting)

  loop every 1500 ms while tab visible
    H->>API: GET /api/rooms/{code}
    F->>API: GET /api/rooms/{code}
    API->>RS: getRoom
    RS->>GE: toPublic(room, rounds)
    API-->>H: RoomPublic (no-store)
  end

  H->>API: POST /api/rooms/{code}/answer { hostToken, n, text }
  API->>API: modelConfigured and limitModel(req, 1) decide offline
  API->>RS: answerRound
  RS->>GE: answer(round, isHost, text, text + " x", Math.random) as a pre-check
  RS->>M: generateDrafts(brief, question, count 1, lengthHint) or fallbackDrafts
  M-->>RS: twin text
  RS->>GE: answer(round, isHost, text, twin, Math.random)
  Note over GE: both answers set, humanIndex chosen, status guessing
  RS->>DB: UPDATE rounds ... WHERE human_answer IS NULL
  RS-->>H: 200 RoomPublic (round guessing, answers shuffled)

  F->>API: POST /api/rooms/{code}/guess { n, guess }
  API->>RS: guessRound
  RS->>GE: guess(round, g)
  RS->>DB: UPDATE rounds SET guess ... WHERE guess IS NULL
  RS-->>F: 200 RoomPublic (round revealed, humanIndex, fooled)

  H->>API: DELETE /api/rooms/{code} { hostToken }
  API->>RS: deleteRoom
  RS->>DB: DELETE room (rounds cascade)
```

### Where each scope item lives

| Scope item | Code | Requirements |
|---|---|---|
| Host room | `app/api/rooms/route.ts`, `createRoom`, `limitRoomCreate`, `Menu.open` in `play/page.tsx`, `saveRoom` in `lib/store.ts` | 1.1 to 1.12 |
| Friend asks | `app/api/rooms/[code]/ask/route.ts`, `askRound`, `game.ask`, `FriendView.ask` | 2.1 to 2.9 |
| Host and twin answer hidden | `app/api/rooms/[code]/answer/route.ts`, `answerRound`, `twinAnswerFor`, `game.answer`, `toPublic` | 3.1 to 3.14 |
| Friend guesses, fool count | `app/api/rooms/[code]/guess/route.ts`, `guessRound`, `game.guess`, `fooledCount`, `Guess` | 4.1 to 4.12 |
| Polling every 1.5 s | `refresh` and the interval in `r/[code]/page.tsx` | 5.1 to 5.8 |
| 24 h expiry and delete | `TTL_MS`, `loadRoom`, `deleteRoom`, `forgetRoom`, `wipeAll` | 6.1 to 6.8 |
| Solo demo against Mara | `BeTheFriend` and `BeTheHuman` in `play/page.tsx`, `SOLO_ROUNDS`, `FRIEND_QUESTIONS`, `SEED_FRIEND` in `lib/seed.ts` | 7.1 to 7.11 |
| State machine | `lib/game.ts`, `lib/game.test.ts` | 8.1 to 8.7 |
| Privacy | `lib/server/limit.ts`, `lib/server/http.ts`, `lib/server/db.ts` | 9.1 to 9.7 |
| Share preview and app icon | `app/(app)/r/[code]/opengraph-image.tsx`, `lib/share.ts`, `app/icon.svg` | 10.1 to 10.15 |

## Components and interfaces

### `lib/game.ts` (pure)

```ts
export type RoundState = {
  n: number; asker: string; question: string; askedAt: number;
  humanAnswer: string | null; twinAnswer: string | null;
  humanIndex: 0 | 1 | null; guess: 0 | 1 | null;
};
export type RoomState = { code: string; hostName: string; createdAt: number; expiresAt: number };
export type GameError =
  | "open_round" | "no_round" | "already_answered" | "not_waiting" | "not_guessing"
  | "already_guessed" | "bad_guess" | "not_host" | "same_answer" | "too_many_rounds";
export type Result<T> = { ok: true; value: T } | { ok: false; error: GameError };
export const MAX_ROUNDS = 50;

roundStatus(r): "waiting" | "guessing" | "revealed"
openRound(rounds): RoundState | undefined
ask(rounds, asker, question, now): Result<RoundState>
answer(round, isHost, humanAnswer, twinAnswer, random): Result<RoundState>
guess(round, g: unknown): Result<RoundState>
twinAnswerOk(human, twin): boolean
normAnswer(s): string
pickHumanIndex(random): 0 | 1
fooledCount(rounds): number
roundToPublic(r): RoundPublic
toPublic(room, rounds): RoomPublic
errorStatus(e): number
```

Rules, with the criteria they satisfy:

- `roundStatus`: `revealed` when `guess` and `humanIndex` are non-null, `guessing` when both answers exist, else `waiting` (8.1).
- `ask` refuses with `open_round` while any Round is not revealed, and with `too_many_rounds` at `MAX_ROUNDS`. The new `n` is the highest `n` plus 1 (2.3, 2.4, 2.5).
- `answer` checks in this order: `not_host`, `no_round`, `already_answered`, `not_waiting`, `same_answer`. It sets `humanIndex` from `pickHumanIndex(random)` (3.3, 3.4, 3.5, 3.9).
- `guess` checks `no_round`, `bad_guess`, `already_guessed`, `not_guessing`, in that order (4.2 to 4.5).
- `twinAnswerOk` returns false for a blank twin text and for texts that are equal after `normAnswer` (lowercase, NFKC, punctuation stripped, letters, digits and pictographs kept) (3.8, 8.4).
- `roundToPublic` sets `answers` only from `guessing` on, ordered by `humanIndex`. It sets `humanIndex` and `guess` only when `revealed` (3.11, 3.12, 3.13, 4.6).
- `toPublic` sorts by `n` and sets `fooled` from `fooledCount` (4.7, 8.5).
- `errorStatus`: 404 for `no_round`, 403 for `not_host`, 400 for `bad_guess`, 409 otherwise (8.6).

All functions take their inputs and return new objects. `answer` and `guess` use spread, so the input Round is never mutated (8.3). The random function is a parameter (8.7).

### `lib/server/rooms.ts` (server only)

```ts
createRoom(twin: TwinBrief): Promise<CreateRoomResponse>
getRoom(code: string): Promise<RoomPublic>
askRound(code, asker, question): Promise<RoomPublic>
answerRound(code, hostToken: unknown, n, text, opts: { offline: boolean }): Promise<RoomPublic>
guessRound(code, n, g: unknown): Promise<RoomPublic>
deleteRoom(code, hostToken: unknown): Promise<void>
normCode(code): string   // throws HttpError(404, "room_not_found") for a bad code
```

- `TTL_MS` is 24 hours. `createRoom` deletes `expires_at < now()` first, makes a 24 byte `hostToken` with `randomBytes(24).toString("base64url")`, and tries up to 8 codes with `ON CONFLICT (code) DO NOTHING` (1.2, 1.3, 1.4, 1.5, 1.11, 6.1).
- `tokenHash(t)` is `sha256("doppel-host:" + t)`. `tokenMatches` rejects tokens shorter than 16 or longer than 128 characters, then compares with `timingSafeEqual` (3.2, 3.3).
- `loadRoom` filters `expires_at > now()` and throws `room_not_found` otherwise (2.9, 6.1).
- `askRound` calls `game.ask`, then inserts with a `HAVING coalesce(bool_and(guess IS NOT NULL), true)` guard. A unique violation (`23505`) or an empty insert result becomes `open_round` (2.6).
- `answerRound` pre-checks the transition with a placeholder twin text so that no model call is spent on an illegal move. It then calls `twinAnswerFor`, calls `game.answer` again with the real text, and runs `UPDATE ... WHERE human_answer IS NULL`. An empty result becomes `already_answered` (3.5, 3.6, 3.9, 3.10).
- `twinAnswerFor` passes only `lengthHint = "about N words"` to `generateDrafts`. Its fallback chain is: first draft, one model retry with `steer: "phrase it a different way"` (only when the first draft came from the model), `fallbackDrafts(brief, question, 3)`, `perturb`, and a final `" lol"` suffix (3.6, 3.7, 3.8).
- `guessRound` calls `game.guess`, then runs `UPDATE ... WHERE guess IS NULL AND human_answer IS NOT NULL AND twin_answer IS NOT NULL`. An empty result becomes `already_guessed` (4.5).
- `deleteRoom` reads `host_token_hash`, answers 404 or 403, then runs `DELETE FROM rooms WHERE code = ...`. The `rounds.code` foreign key cascades (6.3, 6.4, 6.5).

### Routes

| Route | Body limit | Validation | Success | Errors |
|---|---|---|---|---|
| `POST /api/rooms` | 96,000 bytes | `sanitizeBrief(body.twin)`, then `limitRoomCreate` | 201 `CreateRoomResponse` | 400, 413, 429 `rate_limited`, 503 |
| `GET /api/rooms/[code]` | none | `normCode` | 200 `RoomPublic` | 404 `room_not_found`, 503 |
| `DELETE /api/rooms/[code]` | 2,000 bytes | `hostToken` | 200 `{ ok: true }` | 403 `not_host`, 404 |
| `POST /api/rooms/[code]/ask` | 4,000 bytes | `asker` 1 to 40, `question` 1 to 280 | 201 `RoomPublic` | 400, 404, 409 |
| `POST /api/rooms/[code]/answer` | 4,000 bytes | `hostToken` string, integer `n` at least 1, `text` 1 to 500 | 200 `RoomPublic` | 400, 403, 404, 409 |
| `POST /api/rooms/[code]/guess` | 1,000 bytes | integer `n` at least 1, `guess` 0 or 1 | 200 `RoomPublic` | 400, 404, 409 |

All handlers are wrapped in `handle(fn, DB_DOWN)`. `json()` sets `cache-control: no-store` (5.7). An unexpected error becomes 503 `db_unavailable` (5.8).

The answer route computes `offline = !modelConfigured() || !(await limitModel(req, 1)).ok` and passes it to `answerRound`. The route never answers with an error because of a model limit (3.7).

### Client

- `lib/client.ts`: `rooms.create`, `rooms.get`, `rooms.ask`, `rooms.answer`, `rooms.guess`, and `ApiFail(status, message)`.
- `lib/store.ts`: `saveRoom`, `forgetRoom`, `getRooms` over `doppel.rooms.v1`, `updateStats`, and `wipeAll` (6.2, 6.8).
- `app/(app)/r/[code]/page.tsx`:
  - `POLL_MS = 1500`. `refresh` runs at mount and from a `setInterval`; the interval body skips the call unless `document.visibilityState === "visible"`. The effect cleanup clears the timer and aborts the request (5.1, 5.2, 5.3).
  - A 404 sets `gone` and calls `forgetRoom`. Another non-abort error sets `netErr` and shows "reconnecting" (5.5, 6.6).
  - `HostView` shows the share card, the answer box while a round is `waiting`, the shuffled cards while `guessing`, the last revealed round, and the two-step delete (1.7, 3.1, 6.2).
  - `HostView` counts each revealed round once through `doppel.counted.v1` and skips Mara rooms (4.11, 4.12).
  - `FriendView` asks for a name (stored in `sessionStorage` as `doppel.friendName`), shows the ask form with 4 suggestions, the typing state, and the guess cards (2.1, 2.2, 4.1).
  - `Scoreboard` shows `fooled` out of the revealed count with host or friend wording (4.9). The footer states the AI authorship and the time left (4.10, 6.7).
- `app/(app)/play/page.tsx`:
  - `Menu.open` builds the brief with `briefWithMemory(twin ?? getDemoTwin(), "a friend asks you a personal question", 20)`, creates the room, saves the token and navigates (1.1, 1.6, 1.9, 1.10).
  - `BeTheFriend` uses `SOLO_ROUNDS` without `LANDING_ROUND`, `draft(mara, question, { count: 1, lengthHint })`, `pickHumanIndex(Math.random)`, `twinAnswerOk`, and a prefetch map for the next round (7.1 to 7.5).
  - `BeTheHuman` uses `FRIEND_QUESTIONS`, `SEED_FRIEND` and `likeness` from `lib/style.ts` with a random offset in [-8, 8) (7.6 to 7.8).
- `components/Guess.tsx`: props `answers`, `humanIndex`, `guess`, `onGuess`, `humanName`, `disabled`, `twinBy`, `verdict`. It is revealed when both `humanIndex` and `guess` are defined, and then stamps `HUMAN` and `TWIN` on the cards (4.8).

### Share preview and app icon (Requirement 10)

Two static assets, both outside the room data path. They follow the Next 16 file conventions for metadata images and icons: a file named `opengraph-image.tsx` inside a route segment, and `app/icon.svg` at the app root. Next emits the `og:image*` tags and the `<link rel="icon">` tag itself, so no page declares them by hand (10.3, 10.14).

#### `lib/share.ts` (pure, no imports)

```ts
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function cleanCode(raw: unknown): string | null   // uppercase, then exactly 5 chars from the alphabet, else null
export const TITLE = "Who's real?";
export const LINE = "One of these is your friend. One is their twin.";
```

The alphabet is repeated here because `opengraph-image.tsx` must not import `lib/server/*` (10.9), and `lib/server/rooms.ts` starts with `import "server-only"`. A test pins the two strings to each other by reading the constant out of the `rooms.ts` source text. The helper lives in `lib/` so `npm test` can run it under Node's strip-types mode, which cannot load a `.tsx` file (6.x of the structure rules: tests sit next to code in `lib/`).

#### `app/(app)/r/[code]/opengraph-image.tsx`

```ts
import { ImageResponse } from "next/og";
import { cleanCode, TITLE, LINE } from "@/lib/share";

const BG = "#0a0b0a";      // Share_Palette: background
const TWIN = "#8ff5bd";    // Share_Palette: phosphor, the twin
const TEXT = "#e9e6da";    // Share_Palette: ivory, text

export const alt = `${TITLE} ${LINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;            // Next 16: params is a Promise
  const shown = cleanCode(code);
  return new ImageResponse(<Card code={shown} />, { ...size });
}
```

- **Layout.** One flex column, 1200 by 630, `BG` background, padding 80. Top: the title in `TEXT` at about 120 px. Middle: the line in `TEXT` at about 48 px, with the words "their twin" in a `<span>` coloured `TWIN`. Bottom row: the code in `TWIN`, set in `monospace`, uppercased, with letter spacing. The bottom row is not rendered when `cleanCode` returns null (10.4, 10.5, 10.6, 10.7). Only flex layout, plain colours and text are used, because `ImageResponse` supports a subset of CSS.
- **Colours.** The three hex values are named constants at the top of the file and appear nowhere else in the app (10.5, 10.15).
- **Font.** The `ImageResponse` default font is used. No font file is required. If a bundled font is added later, it needs a module-scope `readFile` of a local asset (read once per server instance, not per request), and the asset must live in the repository. `monospace` falls back to whatever the renderer provides; the code stays legible.
- **Static rendering.** The file reads no request data, no database and no network (10.9). Next treats it as static for each `code`: the first request renders the PNG and later requests are served from cache. The output is a pure function of the `code` string, so an open, expired, deleted or nonexistent room gives identical bytes (10.10, 10.11).
- **Invalid codes.** `cleanCode` returns null for anything that is not 5 alphabet characters. The route still answers 200 with the card minus the code, and never throws (10.7). It does not call `notFound()`.
- **Labelling.** The line says "their twin", so the card presents the twin as a twin (10.12).

#### Decision: static `alt`, not `generateImageMetadata`

`alt` as an export is a static string and cannot hold the code. The alternative is `generateImageMetadata`, which can return a per-code `alt`, but it returns a list of images, adds an `id` segment to the image URL (`/r/ABCDE/opengraph-image-<id>`) and makes the default function receive `id` as well. That is more machinery for one string that link unfurlers rarely show.

The design uses the static `alt`: `Who's real? One of these is your friend. One is their twin.` This satisfies 10.8, which fixes the alt as that single string for every `code`, and it matches the card text. `generateImageMetadata` was rejected because it adds an id suffix to the image URL (`/r/{code}/opengraph-image-<id>`) for no gain. The image stays at the plain URL `/r/{code}/opengraph-image`.

#### `app/icon.svg`

A static file, no code. `viewBox="0 0 32 32"`, `xmlns` set.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="#0a0b0a"/>
  <path id="d" d="M9 7h6a9 9 0 0 1 0 18H9z" fill="none" stroke="#8ff5bd" stroke-width="3" stroke-linejoin="round"/>
  <use href="#d" x="2.5" y="2.5" opacity="0.35"/>
</svg>
```

The "D" is drawn with a path, so it has no font dependency. The second D is the same path moved 2.5 units down and right, at opacity 0.35, which is the "double beside you" of the product. Next emits `<link rel="icon" href="/icon.svg?..." type="image/svg+xml" sizes="any">` (10.13, 10.14). The exact path is a starting point; check it at 16 px and 32 px in the browser tab.

## Data models

Types come from `lib/types.ts`: `RoomPublic`, `RoundPublic`, `CreateRoomRequest`, `CreateRoomResponse`, `AskRequest`, `AnswerRequest`, `GuessRequest`, `TwinBrief`, `ApiError`. `RoundPublic.status` is `"waiting" | "guessing" | "revealed"`.

Tables, created by `db()` with `CREATE TABLE IF NOT EXISTS`:

```sql
rooms (
  code text PRIMARY KEY,
  host_token_hash text NOT NULL,
  host_name text NOT NULL,
  twin jsonb NOT NULL,                      -- the TwinBrief, kept until expires_at
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL           -- created_at + 24 h
);
CREATE INDEX rooms_expires_idx ON rooms (expires_at);

rounds (
  code text NOT NULL REFERENCES rooms(code) ON DELETE CASCADE,
  n int NOT NULL,
  asker text NOT NULL,
  question text NOT NULL,
  asked_at timestamptz NOT NULL DEFAULT now(),
  human_answer text,
  twin_answer text,
  human_index smallint,
  guess smallint,
  PRIMARY KEY (code, n)
);

hits (key text PRIMARY KEY, count int NOT NULL, window_end timestamptz NOT NULL);
```

Limits in `CAPS` (`lib/server/limit.ts`): `roomsPerHour` 6, `ipPerMinute` 20, `ipPerDay` 300, `globalPerDay` 6000, `memPerMinute` 10, `memPerDay` 100. Room creation uses the key `r:{ipHash}` with a 3600 s window. The answer route uses `limitModel(req, 1)`.

Client storage: `doppel.rooms.v1` (code to `hostToken`), `doppel.counted.v1` (list of `code:n` already counted, last 500), `doppel.stats.v1` (`soloRounds`, `soloFooled`, `friendGuesses`, `friendPickedTwin`), and `sessionStorage` `doppel.friendName`.

## Error handling

| Case | Server behaviour | Client behaviour |
|---|---|---|
| Bad or unknown code, expired room | 404 `room_not_found` | Gone screen, `forgetRoom(code)` (6.6) |
| Wrong `hostToken` | 403 `not_host` | Host answer fails with "Couldn't send. Try again." |
| Ask while a round is open, or at `MAX_ROUNDS` | 409 `open_round`, `too_many_rounds` | "There's already a question in play." (2.4, 2.5) |
| Answer twice | 409 `already_answered` | "That round already has your answer." |
| Guess too early or twice | 409 `not_guessing`, `already_guessed` | "Couldn't send your guess. Try again." (4.4, 4.5) |
| Guess not 0 or 1 | 400 `guess_invalid` | not reachable from the UI |
| Body too large | 413 `too_large` | generic failure text (1.12) |
| Room creation over the hourly cap | 429 `rate_limited` | "Too many rooms from this connection. Try again in an hour." (1.8, 1.9) |
| Database unreachable | 503 `db_unavailable`; the limiter falls back to memory | "reconnecting" while polling; room creation offers the solo games (5.5, 5.8, 9.4) |
| Model missing, capped or timed out | Twin answer from `lib/fallback.ts`, still status 200 | The round completes (3.7) |
| Twin text equals human text | Retry chain in `twinAnswerFor` | none needed (3.8) |
| Lost race on ask, answer or guess | Guarded SQL returns no row, mapped to a 409 | The next poll shows the real state |
| Host closes the tab mid-round | Round stays `waiting` | Host can return, the token is in `doppel.rooms.v1` |

## Correctness Properties

### Property 1: No leak before reveal

For every room and every Round that is `waiting`, `JSON.stringify(toPublic(room, rounds))` contains neither answer. For every Round that is not `revealed`, the output has no `humanIndex` and no `guess`.

**Validates: Requirements 3.11, 3.12**

### Property 2: One open round

For every sequence of valid `ask`, `answer` and `guess` calls, at most one Round is not `revealed`, and `n` rises by 1 each time.

**Validates: Requirements 8.2**

### Property 3: Failed moves change nothing

For every illegal call, the result is `{ ok: false }` and the input Round is deep-equal to its value before the call.

**Validates: Requirements 8.3**

### Property 4: Twin differs from human

For every pair of strings, `twinAnswerOk` is false when `normAnswer` of both is equal, and false when the twin text is blank.

**Validates: Requirements 8.4**

### Property 5: Fool count

`fooled` equals the number of revealed Rounds where `guess !== humanIndex`, for every list of Rounds.

**Validates: Requirements 4.7**

### Property 6: Position of the human answer

For every `guessing` Round, `answers[humanIndex]` equals the human answer.

**Validates: Requirements 3.13**

### Property 7: Share preview is room-independent

For every string `code`, `cleanCode(code)` returns either null or the uppercase 5 character code, never throws, and returns null when the input is not 5 alphabet characters. The text of the card and the `alt` are built from `TITLE`, `LINE` and that result only, so for any two inputs with the same `cleanCode` result the card text is equal, whatever the state of any room.

**Validates: Requirements 10.6, 10.7, 10.10, 10.11**

## Testing strategy

Tests run with `npm test` (`node --test --experimental-strip-types lib/*.test.ts`) and need no network.

Covered today by `lib/game.test.ts`:

- `ask` creates round 1 as `waiting`; `ask` is refused while a round is `waiting` or `guessing`; `ask` works after a reveal and `n` increments; `ask` is refused at `MAX_ROUNDS` (2.3, 2.4, 2.5).
- `answer` refuses a non-host, a missing round, and a second answer; refuses a twin text equal to the human text; uses the injected random for `humanIndex` (3.3, 3.4, 3.5, 3.8, 3.9, 8.7).
- `guess` refuses while `waiting`, a missing round, a value of 2 or the string "0", and a second guess (4.2 to 4.5).
- `toPublic` hides answers while `waiting`, shows shuffled answers while `guessing` without `humanIndex`, reveals after the guess and counts wrong guesses in `fooled` (3.11, 3.12, 3.13, 4.6, 4.7, 8.5).
- `errorStatus` maps `no_round`, `not_host` and `open_round` (8.6).

Gaps to close:

- A property test over random sequences of `ask`, `answer` and `guess` using a hand-written seeded generator, because no property-testing dependency is allowed without a written reason. It checks at most one Open_Round, strictly increasing `n`, input Rounds unchanged after a failed move, and no human answer in the `waiting` JSON (8.2, 8.3, 8.5).
- A property test for `twinAnswerOk` over generated strings: equal after normalisation means false, blank means false, symmetric in case and punctuation (8.4).
- A test for `errorStatus` on all ten `GameError` values (8.6).
- A test that the host's name is the only identity in `toPublic` output and that `JSON.stringify(toPublic(...))` for a `waiting` Round contains neither answer (3.11).
- Tests for `lib/server/rooms.ts` helpers that need no database. `normCode` and `tokenMatches` are not exported today, so the design adds a small export or moves them to a pure module before testing them (2.9, 3.2).
- Share preview (Requirement 10):
  - `lib/share.test.ts`: a property test with the same hand-written seeded generator over random strings, including empty, long, lowercase, non-ASCII and strings with characters outside the alphabet. It checks Property 7 and that `cleanCode` never throws (10.6, 10.7). Example tests pin `TITLE` and `LINE`, and check that `ROOM_CODE_ALPHABET` equals the alphabet in `lib/server/rooms.ts` read as source text.
  - A source check, run in the same test file or by the `privacy-audit` hook: `opengraph-image.tsx` has no import from `lib/server`, no `fetch`, no `process.env`, and contains the three hex constants (10.5, 10.9). `app/icon.svg` parses as XML and contains `#0a0b0a` and `#8ff5bd` (10.13).
  - A route check against a built or preview app: `GET /r/ABCDE/opengraph-image` returns 200, `content-type: image/png`, and a PNG header with width 1200 and height 630 (10.1). The bytes for an existing room and for a nonexistent code such as `ZZZZZ` are equal (10.10). `GET /r/bad!/opengraph-image` returns 200 (10.7). A page under `/r/ABCDE` carries `og:image`, `og:image:alt`, `og:image:type`, `og:image:width`, `og:image:height` and a `rel="icon"` link with `type="image/svg+xml"` (10.3, 10.14). Run it on a Vercel preview, not locally.
- An integration pass with the `doppel-qa` agent against a Vercel preview at 390 px: one hosted round across two tabs, one `BeTheFriend` round, one `BeTheHuman` round, delete, and the gone screen (1.7, 5.1, 6.2, 6.6, 7.1, 7.6).

## Differences from the earlier draft

The earlier draft described these items. The code does not have them, and none is required by a steering rule, so the spec follows the code.

- `MAX_ROUNDS` is 50, not 10. Room creation is capped at `CAPS.roomsPerHour` 6, not 10.
- Field limits are `asker` 40, `question` 280 and answer 500, not 24, 200 and 300.
- The twin answer is produced inside the answer request, after the host answers, not when the question arrives. This is why the twin never sees the human answer and why the host answer box is the only thing that can start a model call.
- The brief holds 20 examples from `Menu.open`, within the server limit `LIMITS.examples` of 24.
- `GET /api/rooms/{code}` has no ETag, no 304, no per-IP poll limit and no 5 s backoff. The tab does not poll immediately when it becomes visible. It waits for the next 1.5 s tick.
- Solo modes do not call `ask`, `answer` or `guess`. They use only `pickHumanIndex` and `twinAnswerOk` from `lib/game.ts`.
- There are two solo modes, `BeTheFriend` and `BeTheHuman`, and solo twin answers come from `draft()` in `lib/client.ts`, not from the room routes.
- There is no `twinMode` on `RoundPublic`, and no `twin_mode` column.
- Delete is a plain `DELETE` of the room row. Rounds go through the foreign key cascade, not an explicit transaction.

## Open issues

These are cases where the code breaks `.kiro/steering/consent-and-labelling.md`, `.kiro/steering/voice-and-tone.md` or `.kiro/steering/product.md`. The requirements state the rule. The code needs a change.

1. **Twin label ignores the mode.** `components/Guess.tsx` sets `twinBy = "gpt-5.4-mini"` and stamps `TWIN · gpt-5.4-mini` on every revealed twin card. When the answer came from `lib/fallback.ts`, labelling rule 5 requires the offline label. The server does not record the mode: `answerRound` takes `opts.offline` but `rounds` has no `twin_mode` column and `RoundPublic` has no `twinMode` field. The stamp text also does not use the plate caption form `Fig. 5 · Mouth, ...`. Fix: add `twinMode?: "model" | "offline"` to `RoundPublic` in `lib/types.ts` first, add `twin_mode text` to `rounds` with an idempotent `ALTER TABLE rounds ADD COLUMN IF NOT EXISTS twin_mode text` in `DDL`, make `twinAnswerFor` return the mode (the model retry path and the fallback path set it), expose it from `roundToPublic` only when `revealed`, and pass the matching Twin_Label to `Guess` as `twinBy`. Affects 3.14, 4.8.
2. **Solo reveal has the same label gap.** `BeTheFriend` and `BeTheHuman` read only `d.drafts[0]?.text` and drop `DraftResponse.mode`, so an offline solo twin answer is stamped as the model. Fix: keep `mode` from `draft()` per round and pass the Twin_Label to `Guess`. Affects 7.10.
3. **HEART is not labelled.** `Room_Page` shows a `live` dot but no `Fig. 7 · Heart, live room` label, and `pulse("nerves", 500)` fires on every successful poll, not only on a change in room state. Labelling rule 5 requires the label next to the output. Fix: add the label to the room header, and call `pulse` only when the new `RoomPublic` differs from the previous one. Affects 5.6.
4. **Simulated friend picks count as friend picks.** `BeTheHuman` increments `friendGuesses` and `friendPickedTwin` for Theo's pick, and the page text says "Theo picked", although the pick is produced by `likeness()` plus a random offset. `product.md` says the replacement meter's winning stage rests on what real friends pick, and says the meter is an honest metric. Fix: keep Theo's results in `soloRounds` and `soloFooled`, or in a new simulated counter, and say "simulated pick" on the reveal. Affects 7.7, 7.11.
5. **Error log can carry content.** `handle` in `lib/server/http.ts` logs `e.message.slice(0, 200)`. The logging rules allow only `err.name` and the status, because messages from the database driver or the model client can echo a question, an answer or a brief. Fix: log the route name, `err.name` and the status. Affects 9.5, 9.6.
6. **IP hash has no daily salt.** `ipHash` in `lib/server/http.ts` hashes `"doppel-ip:" + clientIp(req)` with a fixed prefix. Consent rule 14 requires a daily salt so that a stored key cannot be linked across days. The keys `r:{ipHash}` in `hits` live for an hour, and `d:{ipHash}` for a day, but a fixed hash of an IPv4 address is easy to reverse. Fix: include the UTC date in the hashed string. Affects 9.2, 9.3.
7. **Only room creation and the answer route are limited.** `ask`, `guess` and `GET` have no per-IP limit. `MAX_ROUNDS` bounds storage per room, and rooms expire, so this does not break a steering rule. It does allow one client to fill the 50 rounds of a room, or to poll hard. Recorded for a decision, no change proposed.
8. **A hosted `Mara` room asks a real person to answer in Mara's voice.** When the Host has no twin of their own, `Menu.open` sends Mara's brief and the Host answers as Mara. Consent rule 1 says Doppel never builds a twin of someone else on purpose. The room page says "Mara's" in the footer and the menu says "you'll host as Mara", so the use is visible, but the Host's own typed answers are not saved to a twin. Recorded for a decision, no change proposed.
9. **Share card and icon break the design system palette.** `.kiro/steering/design-system.md` says the product is albumen paper and sepia ink, has no dark mode, and shows the twin only in cyanotype blue (`--spirit` `#1d4e74`). The Share_Preview_Image and `app/icon.svg` use a dark phosphor palette on purpose: `#0a0b0a` background, `#8ff5bd` twin, `#e9e6da` text. They are off-site chrome seen in chat apps and browser tabs. `ImageResponse` and a standalone SVG cannot read the CSS variables in `app/globals.css`, so the hex values are written inline as constants. Requirement 10.15 limits the exception to these two files. The steering file is unchanged; the decision is whether to add a one-line exception there, or to restyle both assets to the paper and cyanotype tokens (also inlined). Affects 10.5, 10.15.
