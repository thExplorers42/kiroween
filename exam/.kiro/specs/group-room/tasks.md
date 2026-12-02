# Implementation Plan: Group Room

## Overview

Build the server side of the group room bottom-up: the pure engine (`api/_lib/game.js`), then the storage adapter, HTTP helpers, the single endpoint, and the dev server, and finally the two test suites. Each step is wired into the previous one, so nothing is left orphaned. The language is plain JavaScript (ESM, Node). There are no extra dependencies: tests use `node:test` and `node:assert` only, and property tests are seeded-rng loops (`makeRng` and `forAll` from the design, 200 runs, seed and iteration reported on failure). No fast-check.

Requirement numbering note: Requirement 5 had a duplicate "4". It is renumbered 1 to 8 in `requirements.md` and the design's property references are updated to match (5.4 lobby fragment is null, 5.5 own fragment only, 5.6 exclusions, 5.7 no `you` without a Caller, 5.8 fragment stays after leaving `in`).

## Tasks

- [x] 1. Implement the pure state machine in `api/_lib/game.js`
  - [x] 1.1 Create the module skeleton, constants, `createRoom` and input helpers
    - Export `createRoom({ minutes, now, rng })`, `isValidMinutes(minutes)` (only 10, 20, 80; default 20 when omitted) and `normalizeCode(code)` (upper-cases, returns null unless 4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ`), so `api/room.js` holds no rule
    - The room gets: phase `lobby`, seat 1 as host with status `in`, a rng-drawn 4-letter Code, a rng-drawn Token, `createdAt = now`, `fragmentShuffle` (a permutation of 0..7 from rng), empty `fragmentOrder`, counters, and empty `messages` and `events`
    - Export `isExpired(room, now)` (6 hours or older)
    - Use no `Date.now()`, `Math.random()` or I/O. Keep the room JSON-serializable
    - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2.6, 2.7, 2.8, 13.1, 13.2, 13.3, 15.1, 15.2, 15.5, 15.6_

  - [x] 1.2 Add the fragment texts and `assignFragments(shuffle, n)`
    - Store the eight texts from Requirement 5.1 as a constant (index 7 is misleading)
    - `assignFragments` takes the first `n` entries of the shuffle and, if 7 is missing, replaces the last of the `n` entries with 7. With `n = 1` the result is `[7]`
    - Export it for unit tests
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 1.3 Implement `join(room, now, rng)`
    - Assign the lowest unused seat from 2 to 8 with alias "Candidate N" and a Token distinct from every other Token in the room (redraw on collision)
    - Return `{ room, result: { token, seat } }`, or `{ room, error }` with `full` when 8 seats are taken and `started` when the phase is not `lobby`. Check `full` before `started`
    - Set the new seat's `lastSeen` to `now`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.8_

  - [x] 1.4 Implement `advance(room, now)` and the clock
    - Derive the phase from `startAt`, `returnAt` and `endsAt`: `briefing` before `startAt`, `sitting` before `returnAt`, `return` before `endsAt`, else `ended`
    - Append a `return` event on entering `return`. At `endsAt` set every `in` seat to `timeout` and append an `end` event. Set `ended` when no seat is `in` after the sitting has started
    - Export a clock helper: `max(0, round(4800 * (1 - (now - startAt) / D)))`, `D = minutes * 60000`
    - Make it idempotent for the same `now`, and a no-op when `now` is earlier than one already applied (track the latest applied time in the room). Never touch seats already out of `in`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.9, 4.10, 9.6, 9.8_

  - [x] 1.5 Implement `applyAction` core, `start` and `ping`
    - `applyAction(room, seat, action, payload, now)` returns `{ room, result? }` on success and `{ room, error }` with the room unchanged on rejection. Add a shared event-append helper with strictly increasing ids
    - Set `lastSeen = now` for the acting seat
    - `start`: host only (`not_host`), phase `lobby` (`wrong_phase`), at least 2 seats unless `payload.solo === true` (`too_few`). Set `startAt = now + 40000`, `returnAt = startAt + D*75/80`, `endsAt = startAt + D`, phase `briefing`, `fragmentOrder = assignFragments(fragmentShuffle, seatCount)`, `lensSeat` chosen by rng among `in` seats, and append a `start` event. Because the signature has no rng, derive the lens choice from state fixed at creation (for example a value drawn at `createRoom`) so `start` stays pure and deterministic
    - `ping`: succeeds in any phase and only updates `lastSeen`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 10.3, 10.4, 11.4, 15.3, 15.4_

  - [x] 1.6 Implement `say`, `spoil`, `leave`, `speak` and the lens handover helper
    - Check order for all five: phase (`wrong_phase` outside `sitting` and `return`), then seat status (`not_in`), then payload (`bad_input`), then rate limit for `say` (`slow` under 700 ms since that seat's last accepted `say`)
    - `say`: trim, require 1 to 240 characters, append `{ id, seat, text, at }` with strictly increasing ids, keep the latest 120, record the seat's last accepted `say` time
    - `spoil`, `leave`, `speak` (`to` must be `invigilator` or `guard`): set `spoiled`, `left`, `spoke` and append a status event of the same kind. Keep alias and earlier messages. A status never returns to `in`
    - Handover helper: when the lens holder leaves `in`, give `lensSeat` to the lowest-numbered `in` seat and append a lens event, or set null when none is left. Set `ended` when no seat is `in`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10_

  - [x] 1.7 Implement `lens` and `answer`
    - `lens`: phase `sitting` or `return` (`wrong_phase`), seat `in` (`not_in`), caller holds the lens (`no_lens`), `toSeat` exists and is `in` (`bad_target`). Naming the holder's own seat changes nothing and appends no event. Otherwise set `lensSeat` and append a lens event
    - `answer`: phase `return` only (`wrong_phase`), seat `in` (`not_in`), value one of `no`, `question`, `time` (`bad_input`). `no` gives `passed`, the others `failed`. Record the answer and append a `passed` or `failed` event. Call the handover helper when the answering seat held the lens
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.6, 9.1, 9.2, 9.3, 9.4, 9.5, 9.7_

  - [x] 1.8 Implement `view(room, seat, now)` and export the five functions
    - Build the Public_State field by field (never spread the room): `code`, `phase`, `now`, `minutes`, `startAt`, `returnAt`, `endsAt`, `clock`, `seats` (`seat`, `alias`, `status`, `here`, `host`), `lensSeat`, `messages`, `events`. `startAt`, `returnAt`, `endsAt` and `clock` are null in `lobby`
    - `here` is true when `now - lastSeen <= 15000`. `host` is true for seat 1 only
    - When `seat` is a number, add `you` with `seat`, `status`, `fragment` (null in `lobby`, otherwise only this seat's text), `hasLens` and `answer`. With null, omit `you`
    - Never emit Tokens, `lastSeen`, other seats' fragments, `fragmentShuffle`, `fragmentOrder` or any `misleading` marker
    - _Requirements: 5.4, 5.5, 5.6, 5.7, 5.8, 8.5, 10.5, 10.6, 10.8, 11.1, 11.2, 11.3, 11.5, 11.6, 11.7, 11.8, 15.1, 15.7_

- [x] 2. Implement the storage adapter in `api/_lib/store.js`
  - [x] 2.1 Implement `createStore()` with the Memory_Store
    - Export `createStore()` returning `{ get, insert, mutate }`. Choose Postgres when `DATABASE_URL` is set, otherwise memory
    - Memory_Store keeps `{ room, version, createdAt }` in a `Map` on `globalThis`, shared by every `createStore()` call in the process
    - `get` returns the room or null. `insert` returns true and saves for a new code, false and no change for an existing one. `mutate(code, fn)` returns null without calling `fn` for an unknown code, otherwise calls `fn(room)`, saves the returned `room`, adds exactly 1 to the version and returns the whole object `fn` returned
    - When `EXAM_STORE_FILE` is set (and `DATABASE_URL` is not), load the file on creation and write the whole map after each write. The Store never inspects game semantics
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.8, 14.9, 14.14, 14.16, 13.2_

  - [x] 2.2 Implement the Postgres_Store
    - Use `neon(DATABASE_URL)` from `@neondatabase/serverless`, imported lazily so memory runs need no package. Accept an optional injected `sql` client so tests can mock it
    - On first use run `CREATE TABLE IF NOT EXISTS exam_rooms (code text primary key, data jsonb not null, version int not null, created_at timestamptz default now())`
    - `mutate` reads `(data, version)`, calls `fn`, then runs `UPDATE ... WHERE code=$1 AND version=$2` using the version read before `fn`. On zero affected rows, re-read and call `fn` again, up to 5 attempts in total, then throw an error that `api/room.js` maps to `busy`
    - Pass every request-derived value as a query parameter, never in the SQL text
    - Add `@neondatabase/serverless` to `package.json` dependencies if it is not listed (it is already allowed by the project tech rules)
    - _Requirements: 14.7, 14.10, 14.11, 14.12, 14.13, 14.15_

- [x] 3. Implement the HTTP helpers in `api/_lib/http.js`
  - [x] 3.1 Implement `readJson(req)` and `send(res, status, obj)`
    - `readJson`: use `req.body` when the platform pre-parsed it (a plain object). Otherwise read the stream and stop once more than 8192 bytes have arrived, then throw `{ code: 'too_big' }`. Throw `{ code: 'bad_json' }` for invalid JSON or a non-object
    - `send`: write the status, a JSON body, `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`
    - _Requirements: 12.2, 12.3, 12.7, 16.1, 16.2, 16.3, 16.4, 16.5_

- [x] 4. Implement the endpoint in `api/room.js`
  - [x] 4.1 Create the handler skeleton, error table and GET
    - `export default async function handler(req, res)`. Read `now` once and pass it to every engine call
    - Add the fixed error code to status table and the static code to message map from the design. Messages never include request data
    - Reject methods other than GET and POST with 405 `bad_method` before reading a body. Map `readJson` errors to 400, and an unknown or missing `action` to 400 `bad_action`
    - GET: validate `code` with `normalizeCode` (400 `bad_input`), look up the room (404 `no_room` when missing or `isExpired`), `advance`, persist through `mutate` only if the room changed, resolve `token` to a seat (403 `bad_token` for an unknown token, including a token from another room), set `lastSeen` for a valid token, reply 200 `{ state }`
    - Map a thrown store conflict to 409 `busy`
    - _Requirements: 4.8, 10.1, 10.2, 10.6, 10.7, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.9, 13.1, 14.13, 17.1, 17.2, 17.6, 17.7_

  - [x] 4.2 Add `create` and `join`
    - `create`: validate `minutes` with `isValidMinutes` (400 `bad_input`), build the room with `createRoom` using the server clock and a real rng, `store.insert`, and on a false result draw a new Code and retry. Reply 201 `{ code, token, seat: 1, state }`
    - `join`: normalise the Code (400 `bad_input`, 404 `no_room` for unknown or expired), then `store.mutate` running `advance` and `join` in one callback. Reply 200 `{ code, token, seat, state }`
    - _Requirements: 1.1, 1.4, 1.7, 2.1, 2.3, 2.4, 2.5, 2.6, 2.7, 13.1, 13.3, 17.3_

  - [x] 4.3 Add the write actions
    - For `start`, `say`, `spoil`, `leave`, `speak`, `lens`, `answer` and `ping`, require `code` and `token`, reject expired rooms with 404, and run `advance` plus `applyAction` inside one `store.mutate` callback
    - Resolve the token to a seat inside the callback. An unknown token gives `bad_token` and leaves the stored room as it was
    - Persist a rejected action's room only as `advance` left it. Map engine errors through the table and reply 200 `{ state }` built with `view` for the caller
    - Keep every game rule in `game.js`. This file only maps and wires
    - _Requirements: 4.8, 6.3, 6.4, 6.5, 6.6, 7.4, 7.5, 7.6, 8.2, 8.3, 8.6, 9.3, 9.4, 9.5, 10.1, 10.2, 10.3, 10.4, 12.8, 15.7, 17.4, 17.5, 17.7_

- [x] 5. Implement the local server in `dev-server.mjs`
  - [x] 5.1 Add the server, CLI port and API routing
    - Dependency-free `node:http` server. Default port 8781, `--port N` for a valid port, `--port 0` binds a free port and prints it to stdout
    - Export `startServer({ port })` returning the listening server, and run it from the CLI only when the file is the entry point, so `tests/api.test.js` can import it
    - Route `/api/room` (any method, with the query string) to the handler in `api/room.js`
    - _Requirements: 17.1, 18.1, 18.2, 18.3, 18.4, 18.5_

  - [x] 5.2 Add safe static serving
    - Serve `/` as `index.html` and other files from the project root with the extension to content-type table from Requirement 18.7
    - Put path resolution in a pure exported function. Decode the path, then respond 404 with no file content for a null byte, a `..` segment, a doubled or encoded separator, a path outside the project folder, or a first segment equal (case-insensitively) to `.kiro`, `api`, `tests`, `kiro-log` or `node_modules`. Also 404 for a missing file
    - Respond 405 to non-GET and non-HEAD methods on static paths
    - _Requirements: 18.4, 18.6, 18.7, 18.8, 18.9, 18.10, 18.11, 18.12, 18.13_

- [x] 6. Write `tests/game.test.js`
  - [x] 6.1 Add the file scaffold and helpers
    - Import `node:test`, `node:assert/strict` and the engine. Define `makeRng` (mulberry32), `RUNS = 200`, `forAll(name, body)` with seed and iteration in the failure message, the generators `pick`, `int` and `randomText`, and `buildRoom(rng, opts)` that reaches a chosen seat count and phase through the public engine API only
    - Tag each property test with `// Feature: group-room, Property N: ...`
    - _Requirements: 19.1, 15.6_

  - [x] 6.2 Write example tests for fragments
    - Assert the eight fixed texts and the `assignFragments` cases: `n = 1` gives `[7]`, a shuffle with 7 inside the first N is kept, and a shuffle with 7 outside has 7 substituted for the last entry
    - _Requirements: 5.1, 5.2, 5.3_

  - [x] 6.3 Write example tests for phase and clock boundaries
    - Check phase and clock at `startAt - 1`, `startAt`, `returnAt - 1`, `returnAt`, `endsAt - 1` and `endsAt` for each of 10, 20 and 80 minutes
    - _Requirements: 19.2, 4.1, 4.2, 4.3, 4.4, 4.6_

  - [x] 6.4 Write example tests for the four disqualification causes
    - Check `spoiled`, `spoke` (invigilator and guard), `left` and `timeout`, each with its exact status event kind
    - _Requirements: 19.3, 7.1, 7.2, 7.3, 9.6_

  - [x] 6.5 Write example tests for the lens
    - Cover a successful pass, a non-holder rejected with `no_lens`, a target not `in` rejected with `bad_target`, and automatic reassignment when the holder leaves
    - _Requirements: 19.4, 8.1, 8.2, 8.3, 7.9_

  - [x] 6.6 Write example tests for answers
    - `no` gives `passed`. `question` and `time` give `failed`
    - _Requirements: 19.5, 9.1, 9.2_

  - [x] 6.7 Write example tests for the `say` rate limit
    - A second `say` 699 ms after the first is rejected with `slow`. At 700 ms it is accepted
    - _Requirements: 19.10, 6.4_

  - [x] 6.8 Write property test for fragment assignment
    - **Property 3: Fragments assigned at start are distinct and include the misleading one once**
    - Loop over seat counts 1 to 8 and at least 100 seeds. Check length N, distinct entries, index 7 exactly once, and an identical result from the same seed
    - **Validates: Requirements 19.7, 5.2, 5.3, 15.6**

  - [x] 6.9 Write property test for fragment privacy
    - **Property 12: Fragments are private and stable**
    - A seat's view has only its own text, no other seat's text, no Token, no `misleading` marker, and its text is unchanged after the seat leaves `in`
    - **Validates: Requirements 19.6, 5.5, 5.6, 5.8, 11.6**

  - [x] 6.10 Write property test for permanent terminal status
    - **Property 18: Terminal status is permanent, alias and history survive**
    - Apply generated action sequences. A seat that left `in` never returns, and its alias and earlier messages stay
    - **Validates: Requirements 19.8, 7.7, 7.8, 9.8**

  - [x] 6.11 Write property test for JSON round trip
    - **Property 35: Round trip through JSON**
    - For generated rooms, a serialize and parse round trip is deep-equal, and `view` of the parsed room equals `view` of the original
    - **Validates: Requirements 19.9, 15.5**

  - [x] 6.12 Write property test for create
    - **Property 1: Create produces a well-formed lobby room**
    - **Validates: Requirements 1.2, 1.3, 1.5, 1.6, 1.8**

  - [x] 6.13 Write property test for invalid minutes
    - **Property 2: Invalid minutes are rejected**
    - Use `isValidMinutes` with negative, fractional, string and other values
    - **Validates: Requirements 1.4**

  - [x] 6.14 Write property test for join
    - **Property 4: Join assigns the lowest free seat**
    - **Validates: Requirements 2.1, 2.2, 2.8**

  - [x] 6.15 Write property test for code handling
    - **Property 5: Malformed or case-folded codes behave correctly**
    - Use `normalizeCode`
    - **Validates: Requirements 2.6, 2.7**

  - [x] 6.16 Write property test for start timing
    - **Property 6: Starting sets timing fields deterministically**
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

  - [x] 6.17 Write property test for start rejections
    - **Property 7: Start is rejected outside valid conditions**
    - **Validates: Requirements 3.6, 3.7, 3.8**

  - [x] 6.18 Write property test for phase derivation
    - **Property 8: Phase is a pure function of time and seat state**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.5, 4.7**

  - [x] 6.19 Write property test for the clock
    - **Property 9: Clock formula is exact and monotonic**
    - **Validates: Requirements 4.6**

  - [x] 6.20 Write property test for timeout
    - **Property 10: Timeout at endsAt**
    - **Validates: Requirements 4.4, 9.6**

  - [x] 6.21 Write property test for advance
    - **Property 11: Advance is idempotent and monotonic**
    - **Validates: Requirements 4.9, 4.10**

  - [x] 6.22 Write property test for spectator and lobby views
    - **Property 13: Spectator and lobby views omit fields correctly**
    - **Validates: Requirements 5.4, 5.7, 10.6, 11.7**

  - [x] 6.23 Write property test for `say`
    - **Property 14: Say appends, validates, and rate-limits correctly**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.7, 6.8**

  - [x] 6.24 Write property test for the message cap
    - **Property 15: Messages are capped at the latest 120**
    - **Validates: Requirements 6.2**

  - [x] 6.25 Write property test for gated actions
    - **Property 16: Status-and-phase gated actions reject uniformly**
    - **Validates: Requirements 6.5, 6.6, 7.5, 7.6, 8.6, 9.4, 9.5**

  - [x] 6.26 Write property test for disqualifying actions
    - **Property 17: Disqualifying actions transition status and log an event**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4**

  - [x] 6.27 Write property test for lens reassignment
    - **Property 19: Lens reassignment on departure**
    - **Validates: Requirements 7.9, 7.10, 9.7**

  - [x] 6.28 Write property test for lens transfer
    - **Property 20: Lens transfer rules**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4**

  - [x] 6.29 Write property test for a single lens holder
    - **Property 21: Exactly one or zero seats hold the lens**
    - **Validates: Requirements 8.5**

  - [x] 6.30 Write property test for answers
    - **Property 22: Answering resolves to passed or failed correctly**
    - **Validates: Requirements 9.1, 9.2, 9.3**

  - [x] 6.31 Write property test for presence
    - **Property 24: Presence threshold is exact**
    - Include the exact 15000 ms boundary
    - **Validates: Requirements 10.5**

  - [x] 6.32 Write property test for the host flag
    - **Property 25: Host flag is exclusive to seat 1**
    - **Validates: Requirements 10.8**

  - [x] 6.33 Write property test for public state shape
    - **Property 26: Public state has a stable, complete shape**
    - **Validates: Requirements 11.1, 11.2, 11.3**

  - [x] 6.34 Write property test for ids
    - **Property 27: Event and message ids are strictly increasing**
    - **Validates: Requirements 6.7, 11.4**

  - [x] 6.35 Write property test for view determinism
    - **Property 28: View is a pure, deterministic function**
    - **Validates: Requirements 11.8**

  - [x] 6.36 Write property test for rejections
    - **Property 29: Rejections are uniform and leak nothing**
    - At engine level: `{ error }` is returned, the room is unchanged, and the error code contains no Token or fragment text
    - **Validates: Requirements 12.1, 12.9, 15.3**

  - [x] 6.37 Write property test for accepted actions
    - **Property 30: Accepted actions always return an updated room with no error**
    - **Validates: Requirements 15.4**

- [x] 7. Write `tests/api.test.js`
  - [x] 7.1 Add the file scaffold and server lifecycle
    - Delete `DATABASE_URL` and `EXAM_STORE_FILE` from `process.env` before importing anything. Start the Dev_Server with `startServer({ port: 0 })` in `before`, close it in `after`, and add a small `call(method, path, body)` helper over `fetch` on localhost. Use `makeRng` and `forAll` copies for later property tests
    - Only localhost traffic
    - _Requirements: 20.1, 20.7, 20.8_

  - [x] 7.2 Write the full HTTP flow test
    - Drive `create`, three `join`s, `start` with a small clock (`solo: true` or 4 seats, `minutes: 10`, and `Date.now` shifted in the test process or short waits so `sitting` and `return` are reached), `say`, `spoil`, `lens` and `answer`
    - Assert at least one each of 201, 200, 400, 403, 404, 409 and 429
    - Assert `Cache-Control: no-store` on every API response, and that no body contains another seat's Token or fragment text
    - _Requirements: 20.2, 20.3, 20.4, 20.6, 12.7, 17.3, 17.4_

  - [x] 7.3 Write the static path rejection tests
    - Assert 404 for `/.kiro/...`, `/api/...` (other than `/api/room`), `/tests/...`, `/kiro-log/...`, `/node_modules/...`, a `..` traversal, an encoded `..`, a doubled separator, a null byte, and different letter cases such as `/API/room.js`
    - _Requirements: 20.5, 18.8, 18.9, 18.10, 18.12_

  - [x] 7.4 Write property test for body parsing
    - **Property 31: Body parsing handles valid, oversized, and malformed input**
    - Call `readJson` with fake request streams and also post over HTTP
    - **Validates: Requirements 12.2, 12.3, 16.1, 16.2, 16.3**

  - [x] 7.5 Write property test for methods and actions
    - **Property 32: Unknown HTTP methods and actions are rejected uniformly**
    - **Validates: Requirements 12.4, 12.5**

  - [x] 7.6 Write property test for response headers
    - **Property 33: Every API response carries the required headers**
    - **Validates: Requirements 12.7, 16.5**

  - [x] 7.7 Write property test for room expiry
    - **Property 34: Rooms expire after six hours**
    - Shift `Date.now` in the test process by 6 hours minus 1 ms and by 6 hours
    - **Validates: Requirements 13.1**

  - [x] 7.8 Write property test for token scoping
    - **Property 23: Token resolution is room-scoped**
    - Use a token from room A against room B's Code
    - **Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.7**

  - [x] 7.9 Write property test for store insert and get
    - **Property 36: Store insert/get round trip and collision behavior**
    - Import `createStore` directly
    - **Validates: Requirements 14.2, 14.3**

  - [x] 7.10 Write property test for `mutate`
    - **Property 37: Mutate contract and version bookkeeping**
    - **Validates: Requirements 14.4, 14.5, 14.14**

  - [x] 7.11 Write property test for file persistence
    - **Property 38: File-persisted Memory_Store round trip**
    - Use a temp file, and remove it afterwards
    - **Validates: Requirements 14.9**

  - [x] 7.12 Write property test for content types
    - **Property 39: Static file content type matches extension**
    - **Validates: Requirements 18.7**

  - [x] 7.13 Write property test for blocked paths
    - **Property 40: Path traversal and blocked paths always 404**
    - Run the exported pure path function over generated adversarial paths
    - **Validates: Requirements 18.8, 18.9, 18.10, 18.12**

  - [x] 7.14 Write property test for static methods
    - **Property 41: Static methods other than GET/HEAD are rejected**
    - **Validates: Requirements 18.13**

  - [x] 7.15 Write mocked-client tests for the Postgres_Store
    - Inject a fake `sql` client. Check table creation, parameterised queries, success after 1 conflict, and a thrown error after 5 conflicts that the handler reports as 409 `busy`
    - _Requirements: 14.10, 14.11, 14.12, 14.13, 14.15_

- [x] 8. Final checkpoint - Ensure all tests pass
  - Run `node --test tests/`. Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster first pass. The required test tasks cover Requirements 19 and 20 directly. The optional ones cover the remaining design properties.
- The user listed only two test files, so store, HTTP helper and dev-server property tests live in `tests/api.test.js`.
- Every property test is a seeded-rng loop with `node:test`. No fast-check or other test dependency.
- `createRoom` has no seat-count input and `start` receives no rng, so the engine fixes the lens pick at creation (task 1.5). If the design should change, update it first.
- Task 1.1 adds `isValidMinutes`, `normalizeCode` and `isExpired` to `game.js` so `api/room.js` stays free of game rules (Requirement 15.7).
- Do not run `node dev-server.mjs` from an agent session. The API tests start it in-process.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1"] },
    { "id": 1, "tasks": ["1.2", "2.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["1.5"] },
    { "id": 5, "tasks": ["1.6"] },
    { "id": 6, "tasks": ["1.7"] },
    { "id": 7, "tasks": ["1.8"] },
    { "id": 8, "tasks": ["4.1"] },
    { "id": 9, "tasks": ["4.2"] },
    { "id": 10, "tasks": ["4.3"] },
    { "id": 11, "tasks": ["5.1"] },
    { "id": 12, "tasks": ["5.2"] },
    { "id": 13, "tasks": ["6.1", "7.1"] },
    { "id": 14, "tasks": ["6.2", "7.2"] },
    { "id": 15, "tasks": ["6.3", "7.3"] },
    { "id": 16, "tasks": ["6.4", "7.4"] },
    { "id": 17, "tasks": ["6.5", "7.5"] },
    { "id": 18, "tasks": ["6.6", "7.6"] },
    { "id": 19, "tasks": ["6.7", "7.7"] },
    { "id": 20, "tasks": ["6.8", "7.8"] },
    { "id": 21, "tasks": ["6.9", "7.9"] },
    { "id": 22, "tasks": ["6.10", "7.10"] },
    { "id": 23, "tasks": ["6.11", "7.11"] },
    { "id": 24, "tasks": ["6.12", "7.12"] },
    { "id": 25, "tasks": ["6.13", "7.13"] },
    { "id": 26, "tasks": ["6.14", "7.14"] },
    { "id": 27, "tasks": ["6.15", "7.15"] },
    { "id": 28, "tasks": ["6.16"] },
    { "id": 29, "tasks": ["6.17"] },
    { "id": 30, "tasks": ["6.18"] },
    { "id": 31, "tasks": ["6.19"] },
    { "id": 32, "tasks": ["6.20"] },
    { "id": 33, "tasks": ["6.21"] },
    { "id": 34, "tasks": ["6.22"] },
    { "id": 35, "tasks": ["6.23"] },
    { "id": 36, "tasks": ["6.24"] },
    { "id": 37, "tasks": ["6.25"] },
    { "id": 38, "tasks": ["6.26"] },
    { "id": 39, "tasks": ["6.27"] },
    { "id": 40, "tasks": ["6.28"] },
    { "id": 41, "tasks": ["6.29"] },
    { "id": 42, "tasks": ["6.30"] },
    { "id": 43, "tasks": ["6.31"] },
    { "id": 44, "tasks": ["6.32"] },
    { "id": 45, "tasks": ["6.33"] },
    { "id": 46, "tasks": ["6.34"] },
    { "id": 47, "tasks": ["6.35"] },
    { "id": 48, "tasks": ["6.36"] },
    { "id": 49, "tasks": ["6.37"] },
    { "id": 50, "tasks": ["8"] }
  ]
}
```
