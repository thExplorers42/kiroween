# Design Document

## Overview

The group room is a server-authoritative, polling-based multiplayer layer for the Exam game. Up to eight
browser clients share one Room identified by a 4-letter Code. All game rules live in a pure state machine;
the HTTP layer and storage are thin, I/O-only shells around it. There is no push channel: clients poll
`GET /api/room` and the state carries its own clock, so every client derives the same phase and countdown
from the server's `now` regardless of poll timing or network jitter.

This design covers six files, all server-side:

- `api/_lib/game.js` — pure state machine (Game_Engine)
- `api/_lib/store.js` — storage adapter (Store)
- `api/_lib/http.js` — body parsing and response helpers (HTTP_Helpers)
- `api/room.js` — the single serverless endpoint (Room_Service)
- `dev-server.mjs` — local static + API server (Dev_Server)
- `tests/game.test.js`, `tests/api.test.js` — test suites

It implements exactly the wire protocol in `.kiro/steering/room-protocol.md` and the rules in
`.kiro/steering/game-rules.md`. The browser client (`js/group.js`) is out of scope.

## Architecture

### Layering

```
┌─────────────────────────────────────────────────────────┐
│ dev-server.mjs  (local only: static files + routes       │
│                  /api/room to api/room.js's handler)     │
└───────────────────────────┬───────────────────────────────┘
                             │ same handler used in both environments
┌───────────────────────────▼───────────────────────────────┐
│ api/room.js  (Room_Service)                                │
│  - reads `now` once per request                            │
│  - parses body via http.js, validates action/shape          │
│  - loads/mutates Room via store.js                          │
│  - calls game.js: advance(), applyAction(), view()          │
│  - maps engine `error` codes to HTTP status + JSON body     │
└───────────┬───────────────────────────────┬─────────────────┘
            │                               │
┌───────────▼───────────┐       ┌───────────▼───────────────┐
│ api/_lib/http.js       │       │ api/_lib/store.js          │
│  readJson, send        │       │ get/insert/mutate          │
│  (no game knowledge)   │       │ Memory_Store | Postgres_Store│
└────────────────────────┘       └───────────┬───────────────┘
                                              │ Room JSON
                                  ┌───────────▼───────────────┐
                                  │ api/_lib/game.js           │
                                  │ createRoom/join/applyAction│
                                  │ /advance/view               │
                                  │ pure, no I/O, no Date.now,  │
                                  │ no Math.random              │
                                  └─────────────────────────────┘
```

The one-way dependency rule: `game.js` depends on nothing. `store.js` depends on nothing but the room
shape it persists (it never inspects game semantics, only `code`/`version`/opaque `data`). `http.js`
depends on nothing. `api/room.js` is the only module that imports all three and is the only place HTTP
status codes and the wire protocol's error-code-to-status mapping exist. `dev-server.mjs` imports
`api/room.js`'s handler and otherwise only touches the filesystem for static assets.

This separation is what Requirement 15.7 ("Game_Engine contains every game rule... Room_Service contains
none") and Requirement 14 (storage interchangeable between Memory_Store and Postgres_Store) require, and
it is what makes `game.js` cheaply property-testable: every function takes `now` and `rng` as arguments,
so tests control time and randomness completely.

### Room phases

```mermaid
stateDiagram-v2
    [*] --> lobby: createRoom()
    lobby --> briefing: start (now' = now+40000 -> startAt)
    briefing --> sitting: now >= startAt
    sitting --> return: now >= returnAt
    return --> ended: now >= endsAt
    briefing --> ended: all seats leave 'in'
    sitting --> ended: all seats leave 'in'
    return --> ended: all seats leave 'in'
    ended --> [*]

    note right of lobby
      no startAt/returnAt/endsAt/clock
      (all null)
    end note
    note right of briefing
      clock implied 4800s
      (now < startAt)
    end note
    note right of sitting
      clock counts down from 4800
    end note
    note right of return
      invigilator back; answer accepted
    end note
    note right of ended
      in seats at endsAt -> timeout
      terminal: no further transitions
    end note
```

Phase is never stored directly — it is derived by `advance(room, now)` from `startAt`/`returnAt`/`endsAt`
and the seats' statuses, and recomputed on every read and write (Requirement 4.8). The "all seats leave
`in`" early-ended edge is reachable from `briefing`, `sitting`, or `return` and always wins over the
time-based transition for that tick.

### Request sequence: create, join, poll, say, spoil

```mermaid
sequenceDiagram
    actor Host
    actor Friend
    participant RS as Room_Service (api/room.js)
    participant GE as Game_Engine (game.js)
    participant ST as Store (store.js)

    Host->>RS: POST {action:create, minutes:20}
    RS->>GE: createRoom({minutes, now, rng})
    GE-->>RS: room (phase lobby, seat1 host, fragmentShuffle drawn from rng, fragmentOrder empty)
    RS->>ST: insert(room)
    ST-->>RS: true (or false on code collision -> retry)
    RS-->>Host: 201 {code, token, seat:1, state (you.fragment null)}

    Friend->>RS: POST {action:join, code}
    RS->>ST: mutate(code, fn)
    ST->>GE: fn(room) calls join(room, now, rng)
    GE-->>ST: {room: updated, result: {token, seat}}
    ST-->>RS: result
    RS-->>Friend: 200 {code, token, seat, state}

    Host->>RS: POST {action:start, code, token}
    RS->>ST: mutate(code, fn)
    ST->>GE: fn(room): advance(room, now) then applyAction(room, 1, 'start', {}, now)
    Note over GE: N = seats present. Assign fragments now:<br/>take first N of fragmentShuffle, force index 7 in exactly once,<br/>write fragmentOrder (one entry per seat). Also pick lensSeat, set timing.
    GE-->>ST: {room: phase briefing, fragmentOrder set, start event}
    ST-->>RS: {room}
    RS-->>Host: 200 {state (you.fragment now set)}

    Friend->>RS: GET /api/room?code=..&token=..
    RS->>ST: get(code)
    RS->>GE: advance(room, now)
    GE-->>RS: room (maybe phase-changed)
    RS->>ST: mutate(code, fn) only if advance changed room
    RS->>GE: view(room, seat, now)
    GE-->>RS: Public_State
    RS-->>Friend: 200 {state}

    Friend->>RS: POST {action:say, code, token, text}
    RS->>ST: mutate(code, fn)
    ST->>GE: fn(room): advance(room, now) then applyAction(room, seat, 'say', {text}, now)
    GE-->>ST: {room: updated-or-unchanged, error?}
    ST-->>RS: {room, error?}
    RS-->>Friend: 200 {state} or 4xx {error, message}

    Friend->>RS: POST {action:spoil, code, token}
    RS->>ST: mutate(code, fn)
    ST->>GE: fn(room): advance(room, now) then applyAction(room, seat, 'spoil', {}, now)
    GE-->>ST: {room: seat -> spoiled, event appended}
    ST-->>RS: {room}
    RS-->>Friend: 200 {state}
```

Fragments are assigned in two steps. `createRoom` only draws the shuffle (Requirement 1.8), so the rng
call order is fixed at creation. `start` assigns fragments to the seats actually present at that moment
(Requirements 5.2, 5.3), because the number of seats is not known until then. `start` is the only place
`fragmentOrder` is written.

Every write (`start`, `say`, `spoil`, `leave`, `speak`, `lens`, `answer`, `ping`) runs `advance()` and the
action inside the same `mutate()` callback, so phase derivation and the action see the identical `now`
and are persisted atomically (Requirement 17.5). Reads run `advance()` against the stored room and persist
the result only when it actually changed the room (Requirement 17.6, 4.8), so a room that nobody writes to
still transitions phases (e.g. into `return`/`ended`) the next time anyone — even a spectator — polls it.

## Components and Interfaces

### `api/_lib/game.js` — Game_Engine

Pure functions, no network/file/`Date.now`/`Math.random` (Requirement 15.2). All randomness and time enter
as arguments.

```js
// rng: () => number in [0, 1), injected so tests can seed determinism
createRoom({ minutes, now, rng }) -> Room
join(room, now, rng) -> { room, result: { token, seat } } | { room, error }
applyAction(room, seat, action, payload, now) -> { room, result? } | { room, error }
advance(room, now) -> room                 // recomputes phase, timeouts, ended; pure, idempotent
view(room, seat, now) -> PublicState        // seat is a seat number or null (spectator)
```

`applyAction` covers `start`, `say`, `spoil`, `leave`, `speak`, `lens`, `answer`, `ping`. `seat` is
resolved from the token by the caller (`api/room.js`); `game.js` never sees a token string inside
`applyAction`/`view` — only a seat number or null — which is what makes "no other seat's token/fragment
ever reaches a Caller" structurally enforceable in one place (`view`).

Fragment assignment inside `game.js` is a small pure helper, `assignFragments(shuffle, n) -> number[]`,
called by `start` (and unit-testable on its own). It takes the first `n` entries of the creation-time
`shuffle` (a permutation of 0..7). If index 7 (the Misleading_Fragment) is not among them, it replaces the
last of the `n` entries with 7. The result has `n` distinct indices with 7 present exactly once. Seat `i`
(in seat order) receives entry `i`. With `n = 1` the lone seat therefore always receives index 7, which is
what Requirement 5.2 requires.

Internally `game.js` keeps one secret per seat (the Token) and the fragment bookkeeping (`fragmentShuffle`,
`fragmentOrder`) inside the `Room` object, but `view()` is the single chokepoint that strips both before
anything leaves the module. Only the seat's own text, `FRAGMENTS[fragmentOrder[i]]`, is ever emitted. `Room` itself is plain JSON (Requirement 15.5): numbers, strings, arrays,
objects, `null`. No `Map`/`Set`/class instances/functions, so `JSON.parse(JSON.stringify(room))` round
trips exactly.

### `api/_lib/store.js` — Store

```js
createStore() -> { get(code), insert(room), mutate(code, fn) }
```

- `get(code)`: returns the stored Room or `null`.
- `insert(room)`: returns `true` and saves if `room.code` is new; returns `false` and leaves storage
  untouched if `room.code` already exists.
- `mutate(code, fn)`: returns `null` without calling `fn` if `code` is absent. Otherwise calls
  `fn(storedRoom)` expecting `{ room, result? , error? }`, saves `room`, and returns that whole object to
  the caller (so `api/room.js` can see `result`/`error` and decide the HTTP response, while the Store
  itself stays game-agnostic and only cares about the `room` field for persistence and versioning).

Two implementations behind the same interface, selected once at module load by environment variable
(Requirement 14.7/14.8):

- **Memory_Store**: a `Map` on `globalThis` (so repeated `createStore()` calls in one process, and hot
  module reloads in dev, share state — Requirement 14.16). Each entry is `{ room, version, createdAt }`.
  If `EXAM_STORE_FILE` is set, every write also serializes the whole map to that JSON file, and the file
  is loaded back in on creation — this is strictly a local/dev convenience, never used when
  `DATABASE_URL` is set.
- **Postgres_Store**: `@neondatabase/serverless`'s `neon(DATABASE_URL)` tagged-template client against
  table `exam_rooms(code text primary key, data jsonb not null, version int not null, created_at
  timestamptz default now())`, created with `CREATE TABLE IF NOT EXISTS` on first use. `mutate` is
  optimistic-concurrency: read `(data, version)`, call `fn`, `UPDATE ... SET data=$1, version=$2 WHERE
  code=$3 AND version=$4` (the version read before `fn` ran); on zero rows affected, re-read and retry
  `fn`, up to 5 attempts total, after which it throws and `api/room.js` reports 409 `busy`. All
  request-derived values travel as query parameters, never string-interpolated into SQL text.

`version` is a Store-owned integer, incremented by exactly 1 per successful `mutate`; `game.js` does not
know it exists.

### `api/_lib/http.js` — HTTP_Helpers

```js
readJson(req) -> Promise<object>   // throws { code: 'bad_json' | 'too_big' }
send(res, status, obj)             // writes status, JSON body, headers
```

`readJson` uses the platform's pre-parsed body when present (Vercel sets `req.body`); otherwise it reads
the stream itself, aborting once more than 8192 bytes have arrived (so an attacker cannot force unbounded
buffering) and signaling `too_big`, or `bad_json` if `JSON.parse` fails or the result isn't a plain
object. `send` always sets `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`
before writing the body, for both success and error responses, so `api/room.js` only ever calls `send`
and never touches `res` headers directly.

### `api/room.js` — Room_Service

```js
export default async function handler(req, res)
```

Single entry point. Responsibilities, strictly in this order per request:

1. Read `now = Date.now()` once; this exact value is threaded through every `game.js` call made while
   handling this request (Requirement 17.7).
2. Branch on `req.method`: anything other than `GET`/`POST` → 405 `bad_method` immediately, no body read.
3. **GET**: read `code`/`token` from the query string. Missing/malformed `code` → 400 `bad_input`.
   Otherwise `store.get(code)`; absent or `createdAt` older than 6h → 404 `no_room`. Else
   `advance(room, now)`, persist via `store.mutate` only if changed, resolve `seat` from `token` (403
   `bad_token` if a token was given but doesn't resolve in this room), reply `200 { state: view(...) }`.
4. **POST**: `readJson(req)` (maps thrown `bad_json`/`too_big` to 400). Validate `action` is one of the
   known set, else 400 `bad_action`. Then:
   - `create`/`join` call `game.js`'s `createRoom`/`join` directly against the Store (`create` retries
     `store.insert` with a fresh Code on collision; `join` goes through `store.mutate`).
   - All other actions (`start`, `say`, `spoil`, `leave`, `speak`, `lens`, `answer`, `ping`) require
     `code` and `token`. Resolve Code's 6-hour expiry the same way as GET. Call `store.mutate(code, fn)`
     where `fn(room)` runs `advance(room, now)` then `applyAction(room, seat, action, payload, now)`
     inside one callback — so the Store commits the phase-advance and the action together, as one
     version bump, or not at all if the action is rejected after advancing (Requirement 12.8: a rejected
     action's `room` is unchanged from what `advance` alone produced, which `store.mutate` will still
     persist since `advance` may legitimately change phase even when the subsequent action fails; what
     must never happen is the *rejected action itself* mutating state).
5. Translate any `{ error: code }` result from `game.js`/`store.js` to the matching HTTP status using a
   single fixed table (below) and reply `send(res, status, { error: code, message })` with a static,
   code-derived message string — never built from request data, so it structurally cannot embed a token
   or fragment (Requirement 12.9).
6. Success replies are always `send(res, status, bodyWithState)` where `bodyWithState` is `{ state }` or
   (for `create`/`join`) `{ code, token, seat, state }`.

Error code → status table (single source of truth inside `api/room.js`):

| code | status | code | status | code | status |
|---|---|---|---|---|---|
| `bad_input` | 400 | `not_host` | 403 | `full` | 409 |
| `bad_json` | 400 | `bad_token` | 403 | `started` | 409 |
| `too_big` | 400 | `not_in` | 403 | `wrong_phase` | 409 |
| `bad_action` | 400 | `no_lens` | 403 | `too_few` | 409 |
| `bad_target` | 400 | | | `busy` | 409 |
| `bad_method` | 405 | `no_room` | 404 | `slow` | 429 |

### `dev-server.mjs` — Dev_Server

Dependency-free Node `http` server. Default port 8781; `--port N` binds `N`; `--port 0` binds an
OS-chosen free port and prints it to stdout (so test setup can read it). Routes `POST`/`GET` on
`/api/room` straight to `api/room.js`'s exported `handler`. For every other path, serves static files
from the project root with the fixed extension → content-type table from Requirement 18.7, after
resolving the path and rejecting (404, no file content) any request that: resolves outside the project
root; falls under `.kiro`, `api`, `tests`, `kiro-log`, or `node_modules` in any letter case; or contains a
`..` segment, a doubled or percent-encoded separator, or a null byte that would reach a blocked or
outside location. Non-GET/HEAD methods on static paths get 405.

### `tests/game.test.js`, `tests/api.test.js`

`node --test tests/`, built-in `node:test` runner only, no extra dependencies (see Testing Strategy).
`game.test.js` exercises `game.js` directly with controlled
`now`/`rng`. `api.test.js` boots `dev-server.mjs` on `--port 0` with `DATABASE_URL` unset (Memory_Store)
and drives it over real HTTP with `fetch`.

## Data Models

### Room (internal, as stored — never sent whole to a client)

```ts
type Room = {
  code: string;               // 4 letters, e.g. "KQWX"
  createdAt: number;          // ms epoch, set at createRoom()
  minutes: 10 | 20 | 80;
  phase: "lobby" | "briefing" | "sitting" | "return" | "ended";
  startAt: number | null;     // set on start(); null in lobby
  returnAt: number | null;
  endsAt: number | null;
  lensSeat: number | null;    // seat number currently holding the lens
  fragmentShuffle: number[];  // permutation of 0..7 drawn from rng at createRoom() (never exposed)
  fragmentOrder: number[];    // [] in lobby; set once by start(): fragment index per seat, by seat index,
                              // length N = seats present at start, distinct, contains 7 exactly once
  nextMessageId: number;      // monotonic counter
  nextEventId: number;        // monotonic counter
  messages: Array<{ id: number; seat: number; text: string; at: number }>; // capped at latest 120
  events: Array<{ id: number; kind: string; seat: number | null; at: number }>;
  seats: Array<{
    seat: number;             // 1-8
    alias: string;            // "Candidate N"
    token: string;            // secret, never sent
    status: "in" | "spoiled" | "left" | "spoke" | "timeout" | "passed" | "failed";
    host: boolean;            // true only for seat 1
    lastSeen: number;         // ms epoch, updated on any authenticated request
    answer: "no" | "question" | "time" | null;
  }>;
};
```

`fragmentShuffle` is fixed at creation. `fragmentOrder[i]` is the fragment text index (0-7) for `seats[i]`
and exists only after `start`; it is derived from `fragmentShuffle` and the seat count at that moment (see
`assignFragments` above). The Misleading_Fragment is always text index 7, so no separate
`misleadingIndex` field is stored. Which seat holds it depends on the shuffle. Both fields exist only
inside `Room` and are stripped by `view()`. Seats cannot join after `start` (Requirement 2.4), so
`fragmentOrder` always covers every seat.

### Public_State (wire shape, from `view()`)

```ts
type PublicState = {
  code: string;
  phase: "lobby" | "briefing" | "sitting" | "return" | "ended";
  now: number;
  minutes: 10 | 20 | 80;
  startAt: number | null;     // null while phase === "lobby"
  returnAt: number | null;
  endsAt: number | null;
  clock: number | null;       // null while phase === "lobby"; else max(0, round(4800*(1-(now-startAt)/D)))
  seats: Array<{ seat: number; alias: string; status: SeatStatus; here: boolean; host: boolean }>;
  lensSeat: number | null;
  messages: Array<{ id: number; seat: number; text: string; at: number }>;
  events: Array<{ id: number; kind: string; seat: number | null; at: number }>;
  you?: {                     // present only when a Caller seat was resolved
    seat: number;
    status: SeatStatus;
    fragment: string | null;  // null in lobby (fragments not yet assigned); after start, this seat's own text
    hasLens: boolean;
    answer: "no" | "question" | "time" | null;
  };
};
```

No Token, no `lastSeen`, no other seat's `fragment`, no `fragmentShuffle`/`fragmentOrder`/`misleading` marker ever appears
here — enforced structurally because `view()` builds this object field-by-field from `Room` rather than
spreading/cloning `Room`.

### Fragment texts (fixed, indexed 0-7; index 7 is the Misleading_Fragment)

The eight strings are exactly those listed in Requirement 5.1, stored as a constant array in `game.js`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a
system — essentially, a formal statement about what the system should do. Properties serve as the bridge
between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Create produces a well-formed lobby room

For any `minutes` in `{10, 20, 80}` (or omitted) and any rng sequence, `createRoom` returns a room with
phase `lobby`, seat 1 marked host with status `in`, a 4-letter code drawn only from
`ABCDEFGHJKLMNPQRSTUVWXYZ`, and `minutes` equal to the supplied value or `20` when omitted. Its `fragmentShuffle` is a permutation of
`0..7` and its `fragmentOrder` is empty (no fragment is assigned yet).

**Validates: Requirements 1.1, 1.2, 1.3, 1.5, 1.6, 1.8**

### Property 2: Invalid minutes are rejected

For any value not in `{10, 20, 80}` (including negative numbers, non-integers, and non-numeric values),
a `create` request is rejected with `bad_input` and no room is created.

**Validates: Requirements 1.4**

### Property 3: Fragments assigned at start are distinct and include the misleading one once

For any rng seed and any seat count N from 1 to 8, a room created from that seed, joined up to N seats and
then started (with `solo: true` when N is 1) has a `fragmentOrder` of length N whose entries are distinct
indices in `0..7`, contain index 7 (the Misleading_Fragment) exactly once, and are a function of the
creation-time shuffle and N only. Running the same seed and inputs twice yields the same `fragmentOrder`.

**Validates: Requirements 5.2, 5.3, 15.6**

### Property 4: Join assigns the lowest free seat

For any room in `lobby` phase with fewer than 8 occupied seats, `join` assigns the lowest unused seat
number in `2..8`, gives it the alias "Candidate N", and returns a token distinct from every other token
already issued in that room.

**Validates: Requirements 2.1, 2.2, 2.8**

### Property 5: Malformed or case-folded codes behave correctly

For any string that is not exactly 4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ` (after upper-casing), `join`
is rejected with `bad_input`; for any valid code, its lower-case form is accepted identically to its
upper-case form.

**Validates: Requirements 2.6, 2.7**

### Property 6: Starting sets timing fields deterministically

For any room in `lobby` with a host, any `now`, and any `minutes` value, `start` sets `startAt = now +
40000`, `returnAt = startAt + D*75/80`, `endsAt = startAt + D` (where `D = minutes*60000`), moves phase to
`briefing`, assigns `lensSeat` to one of the seats that was `in` at start time, and appends a `start`
event. (Fragment assignment at start is covered by Property 3.)

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

### Property 7: Start is rejected outside valid conditions

For any room not in `lobby` phase, `start` is rejected with `wrong_phase`; for any non-host seat, `start`
is rejected with `not_host`; for a room with fewer than 2 seats and no `solo:true`, `start` is rejected
with `too_few`.

**Validates: Requirements 3.6, 3.7, 3.8**

### Property 8: Phase is a pure function of time and seat state

For any `startAt`, `D`, and `now`, the reported phase matches the piecewise definition exactly at and
around each boundary (`startAt`, `returnAt`, `endsAt`), and the room becomes `ended` immediately whenever
no seat is `in`, regardless of time.

**Validates: Requirements 4.1, 4.2, 4.3, 4.5, 4.7**

### Property 9: Clock formula is exact and monotonic

For any `startAt`, `D`, and `now`, `clock` equals `max(0, round(4800 * (1 - (now - startAt) / D)))`, and
for any two times `now1 < now2` within the same sitting, `clock` at `now2` is no greater than `clock` at
`now1`.

**Validates: Requirements 4.6**

### Property 10: Timeout at endsAt

For any room with one or more seats still `in` when `now` reaches `endsAt`, those seats become `timeout`
and the phase becomes `ended`.

**Validates: Requirements 4.4, 9.6**

### Property 11: Advance is idempotent and monotonic

For any room and any `now`, calling `advance` twice with the same `now` yields the same room as calling it
once; calling `advance` with a `now` earlier than one already applied leaves the room unchanged.

**Validates: Requirements 4.9, 4.10**

### Property 12: Fragments are private and stable

For any started room and any seat, the seat's own `you.fragment` is the text at its `fragmentOrder` entry;
no view for any caller ever contains another seat's fragment text, any token, or a misleading marker; and
a seat's `you.fragment` does not change after that seat's status leaves `in`.

**Validates: Requirements 5.5, 5.6, 5.8, 11.6**

### Property 13: Spectator and lobby views omit fields correctly

For any room, `view(room, null, now)` has no `you` key; for any room while phase is `lobby`, every
caller's `you.fragment` is `null` (fragments are not assigned until `start`) and the room's `startAt`/`returnAt`/`endsAt`/`clock` are all `null`.

**Validates: Requirements 5.4, 5.7, 10.6, 11.7**

### Property 14: Say appends, validates, and rate-limits correctly

For any seat with status `in` during `sitting` or `return`, sending `say` with text that trims to 1-240
characters appends exactly one message with a strictly increasing id and the trimmed text, provided at
least 700ms has passed since that seat's last accepted `say`; text that trims to empty or to more than 240
characters is rejected with `bad_input`; a repeat within 700ms is rejected with `slow`; in all rejection
cases `messages` is left unchanged.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.7, 6.8**

### Property 15: Messages are capped at the latest 120

For any sequence of accepted `say` actions in one room, after more than 120 have been accepted, `messages`
contains exactly the 120 most recently accepted ones, still in increasing id order.

**Validates: Requirements 6.2**

### Property 16: Status-and-phase gated actions reject uniformly

For any of `say`, `spoil`, `leave`, `speak`, `lens`, `answer` sent by a seat whose status is not `in`, the
action is rejected with `not_in` and the room is unchanged; for any of these sent during a phase where
that action is not allowed (per the protocol), the action is rejected with `wrong_phase` and the room is
unchanged.

**Validates: Requirements 6.5, 6.6, 7.5, 7.6, 8.6, 9.4, 9.5**

### Property 17: Disqualifying actions transition status and log an event

For any seat with status `in` during an allowed phase, sending `spoil`, `leave`, or `speak {to:
"invigilator"|"guard"}` sets that seat's status to `spoiled`, `left`, or `spoke` respectively and appends
exactly one status event of the matching kind naming that seat; `speak` with any other `to` value is
rejected with `bad_input` and the room is unchanged.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4**

### Property 18: Terminal status is permanent, alias and history survive

For any seat whose status leaves `in` by any means, that status never changes again for the rest of the
room's life, and that seat's alias and all messages it sent before departing remain present and unchanged
in the room.

**Validates: Requirements 7.7, 7.8, 9.8**

### Property 19: Lens reassignment on departure

For any room where the current lens holder's status leaves `in`, if another seat is still `in`, `lensSeat`
becomes the lowest-numbered such seat and a lens event is appended; if no seat remains `in`, `lensSeat`
becomes `null`.

**Validates: Requirements 7.9, 7.10, 9.7**

### Property 20: Lens transfer rules

For any room during `sitting` or `return`, the current lens holder sending `lens {toSeat}` naming a
different seat with status `in` transfers `lensSeat` to that seat and appends a lens event; a non-holder
sending `lens` is rejected with `no_lens`; `lens` naming a seat that does not exist or is not `in` is
rejected with `bad_target`; the holder naming their own seat leaves `lensSeat` unchanged and appends no
event.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4**

### Property 21: Exactly one or zero seats hold the lens

For any room state, at most one seat reports `hasLens: true`; exactly one does whenever `lensSeat` is
non-null, and it matches `lensSeat`; none does when `lensSeat` is `null`.

**Validates: Requirements 8.5**

### Property 22: Answering resolves to passed or failed correctly

For any seat with status `in` during `return`, answering `no` sets status to `passed`, records `answer:
"no"`, and appends a `passed` event; answering `question` or `time` sets status to `failed`, records that
answer, and appends a `failed` event; any other answer value is rejected with `bad_input` and the room is
unchanged.

**Validates: Requirements 9.1, 9.2, 9.3**

### Property 23: Token resolution is room-scoped

For any token that does not belong to any seat in the room named by the request's code — including a
token valid in a *different* room — the request is rejected with `bad_token`; for any token that does
resolve, the matching seat's `lastSeen` is set to the request's `now`.

**Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.7**

### Property 24: Presence threshold is exact

For any seat and any `now`, that seat's `here` is `true` when `now - lastSeen <= 15000` and `false`
otherwise, including exactly at the 15000ms boundary.

**Validates: Requirements 10.5**

### Property 25: Host flag is exclusive to seat 1

For any room, exactly the seat numbered 1 reports `host: true`; every other seat reports `host: false`.

**Validates: Requirements 10.8**

### Property 26: Public state has a stable, complete shape

For any room and any `now`, `view()`'s top-level object contains exactly the keys `code`, `phase`, `now`,
`minutes`, `startAt`, `returnAt`, `endsAt`, `clock`, `seats`, `lensSeat`, `messages`, `events`, and (when a
caller is resolved) `you`; every entry of `seats` has exactly `seat`, `alias`, `status`, `here`, `host`;
`you` (when present) has exactly `seat`, `status`, `fragment`, `hasLens`, `answer`.

**Validates: Requirements 11.1, 11.2, 11.3**

### Property 27: Event and message ids are strictly increasing

For any sequence of actions that append events, their `id`s strictly increase within the room; for any
sequence of accepted `say` actions, message `id`s strictly increase within the room, independently of the
event id sequence.

**Validates: Requirements 6.7, 11.4**

### Property 28: View is a pure, deterministic function

For any room, caller seat (or null), and `now`, calling `view` twice with the same arguments returns
deep-equal results.

**Validates: Requirements 11.8**

### Property 29: Rejections are uniform and leak nothing

For any rejected action of any kind, the response is `{ error, message }` with status in `{400, 403, 404,
409, 429}`, the room is left exactly as `advance` alone would have produced (the rejected action itself
changes nothing), and `message` never contains any seat's token string or any fragment text.

**Validates: Requirements 12.1, 12.9, 15.3**

### Property 30: Accepted actions always return an updated room with no error

For any accepted action, `applyAction` returns an object with the updated `room` and no `error` field.

**Validates: Requirements 15.4**

### Property 31: Body parsing handles valid, oversized, and malformed input

For any JSON-serializable object whose serialized size is at most 8192 bytes, `readJson` returns an
equal object; for any body larger than 8192 bytes, `readJson` signals `too_big` without buffering more
than that limit; for any byte sequence that is not valid JSON or not a JSON object, `readJson` signals
`bad_json`.

**Validates: Requirements 12.2, 12.3, 16.1, 16.2, 16.3**

### Property 32: Unknown HTTP methods and actions are rejected uniformly

For any HTTP method other than GET or POST, the API responds 405 `bad_method`; for any `action` string
not in the known set, the API responds 400 `bad_action`.

**Validates: Requirements 12.4, 12.5**

### Property 33: Every API response carries the required headers

For any request handled by the Room_Service, whether it succeeds or is rejected, the response has
`Cache-Control: no-store` and a JSON content type.

**Validates: Requirements 12.7, 16.5**

### Property 34: Rooms expire after six hours

For any room whose `createdAt` is such that `now - createdAt >= 6 * 3600 * 1000`, every request against
that code behaves exactly as if the room does not exist (404 `no_room`).

**Validates: Requirements 13.1**

### Property 35: Round trip through JSON

For any room produced by any sequence of engine operations, `JSON.parse(JSON.stringify(room))` is deep-
equal to `room`.

**Validates: Requirements 15.5**

### Property 36: Store insert/get round trip and collision behavior

For any room not already present, `insert` returns `true` and a subsequent `get` of that code returns an
equal room; for any code already present, calling `insert` again with a different room returns `false`
and leaves the originally stored room unchanged.

**Validates: Requirements 14.2, 14.3**

### Property 37: Mutate contract and version bookkeeping

For any stored room and any pure function `fn`, `mutate(code, fn)` calls `fn` with the currently stored
room, saves the room returned by `fn`, and returns exactly what `fn` returned; for any code not present,
`mutate` returns `null` without invoking `fn`; for any sequence of N successful `mutate` calls on one
room, its stored version increases by exactly N.

**Validates: Requirements 14.4, 14.5, 14.14**

### Property 38: File-persisted Memory_Store round trip

For any set of rooms inserted and mutated with `EXAM_STORE_FILE` set, reloading a fresh Memory_Store from
that file returns rooms equal to what was last stored.

**Validates: Requirements 14.9**

### Property 39: Static file content type matches extension

For any path whose extension is one of the known static extensions, the Dev_Server responds with the
exact matching content type from the fixed table.

**Validates: Requirements 18.7**

### Property 40: Path traversal and blocked paths always 404

For any request path containing a `..` segment, a doubled or percent-encoded separator, a null byte, or a
blocked folder name (`.kiro`, `api`, `tests`, `kiro-log`, `node_modules`) in any letter case, the
Dev_Server responds 404 and serves no file content.

**Validates: Requirements 18.8, 18.9, 18.10, 18.12**

### Property 41: Static methods other than GET/HEAD are rejected

For any HTTP method other than GET or HEAD on a static path, the Dev_Server responds 405.

**Validates: Requirements 18.13**

## Error Handling

All errors — whether raised inside `game.js` (`applyAction`/`join`/`createRoom` returning `{ error }`),
inside `store.js` (`mutate` throwing after exhausting Postgres retries), or inside `http.js`
(`readJson` throwing `bad_json`/`too_big`) — flow through one place: `api/room.js`'s response path. That
function:

1. Normalizes every error into a `{ error: code }` shape.
2. Looks up `code` in the fixed error-code → status table (see Components above) to get the HTTP status.
   An error code not in the table is a programming bug, not a client-facing scenario, and is treated as
   500 with a generic message, logged server-side — this path is not expected to be reachable and has no
   acceptance criterion driving it.
3. Builds `message` purely from a static map of `code -> English sentence` (e.g. `bad_token: "That token
   isn't valid for this room."`). `message` is never built by interpolating request data, which is what
   guarantees Requirement 12.9 (no token or fragment text can leak into an error message) structurally
   rather than by a runtime check.
4. Calls `send(res, status, { error: code, message })`, which always attaches `Cache-Control: no-store`
   and the JSON content type, matching success responses.

Rejections never partially mutate the Room: `applyAction` either returns `{ room: unchangedRoomRef,
error }` or `{ room: updatedRoom }` with no error, so the `mutate` callback in `api/room.js` always
persists a room that is either the post-`advance` room (if the action afterward failed) or the
fully-applied room (if it succeeded) — never something in between. The Postgres optimistic-concurrency
retry (5 attempts) is itself a recoverable condition from the client's perspective: after exhausting
retries, `store.js` throws, and `api/room.js` turns that into the same uniform `{ error: "busy" }` shape
at 409, so a client never needs to distinguish "lost a concurrency race" from any other 409.

## Testing Strategy

**Property-based tests apply to this feature**, implemented as seeded-rng loops in `node:test` (see Library
below). `game.js` is a pure state machine with explicit `now` and
`rng` inputs and a large structured input space (seat counts, action sequences, timings, text content),
which is exactly the profile PBT is built for. `store.js`'s Memory_Store is likewise pure enough (modulo
the optional file side effect) to property test its round-trip and versioning contract. The Postgres
concurrency-retry behavior (Requirements 14.10-14.13, 14.15) requires a real or heavily mocked Postgres
client and is better served by a small number of integration tests against a mocked `neon` client rather
than PBT. `dev-server.mjs`'s path-safety logic (Property 40) is a pure string/path function over a large
adversarial input space and is a strong PBT candidate even though the module also does file I/O — the
routing decision is computed before any file is touched, so it can be tested as a pure function.

**Library**: none. Per the project tech rules, tests run with `node --test tests/` using the built-in
`node:test` runner and `node:assert`, with no extra dependencies. Properties are written as ordinary
`test()` cases that run a seeded-rng loop (see below). The tradeoff against a library such as fast-check is
that there is no automatic shrinking. Each failing case therefore reports the seed and iteration number so
it can be replayed exactly.

**Seeded-rng loop**: each test file defines two small helpers at the top:

```js
// mulberry32: deterministic PRNG, returns () => number in [0, 1)
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RUNS = 200;
function forAll(name, body) {            // body(rng, i) throws on failure
  test(name, () => {
    for (let i = 0; i < RUNS; i++) {
      const seed = 1000 + i;             // fixed base, so every run is identical
      try { body(makeRng(seed), i); }
      catch (e) { e.message = `seed=${seed} iteration=${i}: ${e.message}`; throw e; }
    }
  });
}
```

The same `makeRng` also serves as the engine's injected `rng`, so "same seed, same output" is checked by
building two rngs from one seed. Small generator helpers (`pick(rng, arr)`, `int(rng, lo, hi)`,
`randomText(rng)`) draw from the same rng. `RUNS` is 200 (at least the 100 that Requirement 19.7 asks
for). Because the seeds are fixed, the suite is deterministic and never flaky.

**Tagging convention**: every property test carries a comment immediately above it:
`// Feature: group-room, Property N: <one-line restatement>` matching one of the 41 properties above, so a
test can always be traced back to its design property and the requirement(s) it validates.

### `tests/game.test.js`

- One `forAll(...)` test per Property 1-30 that is about `game.js` (nearly all of them), each generating
  its inputs from the seeded rng:
  - Rooms/seat states: a `buildRoom(rng, opts)` helper that drives the real engine (`createRoom`, `join`,
    `applyAction`, `advance`) to reach a state with a chosen seat count (1-8) and phase, then applies a
    random sequence of actions. It builds rooms through the public API rather than hand-writing `Room`
    objects, so fragment assignment at `start` is exercised the same way as in production.
  - `rng`: `makeRng(seed)`, passed straight to `createRoom`/`join`.
  - Action sequences: arrays of `{action, payload, seat}` with a mix of valid and invalid actions, used
    for Properties 16, 18, 27, 29.
  - Strings: random strings from a small alphabet that includes empty, all-whitespace, multi-byte
    characters and lengths around 240, for the `say` properties, and random non-enum strings for the
    `bad_input`-on-bad-value properties (Property 2, 17's `speak.to`, 22's `answer`).
- Property 3 loops over seat counts 1 to 8 inside each iteration: create with `makeRng(seed)`, join to N
  seats, `start` (`solo: true` for N = 1), and assert `fragmentOrder` has length N, distinct entries, and
  index 7 exactly once. It repeats the run from the same seed and asserts equality. Property 1 asserts
  that a fresh room's `fragmentShuffle` is a permutation of `0..7` and `fragmentOrder` is empty. Property 13
  asserts `you.fragment === null` for every seat in `lobby`, and Property 12 asserts it becomes a string
  after `start`.
- Example-based unit tests (plain `test()`, no loop) for the fixed scenarios called out directly in
  Requirement 19: the six named boundary instants (`startAt-1/startAt`, `returnAt-1/returnAt`,
  `endsAt-1/endsAt`), the four named disqualification causes with their exact event kinds, the 699ms/700ms
  rate-limit boundary, the fixed 8-fragment text list (Requirement 5.1), and the non-host/wrong-phase/
  too-few rejections for `start`. These are concrete examples because their value is pinned to specific
  named constants, not a range.
- An example for the `assignFragments` edge cases: `n = 1` always yields `[7]`; a shuffle where 7 falls
  inside the first N is kept as is; a shuffle where 7 falls outside the first N has 7 substituted for the
  last of the N entries.

### `tests/api.test.js`

- Boots `dev-server.mjs` via `child_process` or direct `import` + `server.listen(0)` on a random port,
  with `DATABASE_URL` unset so Memory_Store is used, and tears it down in the suite's `after`.
- Example-based integration tests driving real HTTP (`fetch`) through the full flow once: `create` → three
  `join`s → `start` with `solo:true` and a short `minutes` (using a small fixed test clock reached by
  waiting or by a short real `minutes`/timing so the suite completes quickly) → `say` → `spoil` → `lens` →
  `answer`, asserting status codes 201, 200, 400, 403, 404, 409, 429 appear at least once across the
  scenario (Requirement 20.3), the `Cache-Control: no-store` header is present throughout, and no response
  body anywhere in the flow contains any seat's token or any fragment string other than the caller's own.
- Example-based tests for Dev_Server static-path rejection (`.kiro`, `api`, `tests`, `kiro-log`,
  `node_modules`, `..` traversal) hitting the running server directly — this exercises the same logic as
  Property 40 but end-to-end over real HTTP as the acceptance criterion (20.5) specifically asks for.
- No network access outside `localhost` anywhere in either suite (Requirement 20.8); Postgres-specific
  behavior is exercised, if at all, via a separate mocked-client unit test for `store.js`'s
  `Postgres_Store`, not via `api.test.js`.

### Non-PBT areas and why

- **Interface/shape checks** (`game.js` exports the five named functions, `store.js` exports `get`/
  `insert`/`mutate`, `handler` is `api/room.js`'s default export): smoke-checked once, not property
  tested — there's no input space to vary.
- **Static/architectural constraints** (no `Date.now()`/`Math.random()`/network/file access inside
  `game.js`; `advance()` called before every read and write; one `mutate` call per write; `now` read once
  per request; Game_Engine holds all rules and Room_Service holds none): verified by code structure and
  targeted integration tests with mock call counts (e.g. a mock Store that counts `mutate` invocations per
  request), not by generated-input properties, since these are about *how* the code is wired rather than
  what varying inputs produce.
- **Postgres-specific concurrency** (table creation, version-conflict retry up to 5 attempts, `busy` after
  exhaustion, parameterized queries): a handful of integration tests against a mocked `neon` client that
  simulates 0, 1, and 5 consecutive version conflicts, since this needs control over the SQL client's
  behavior that a property generator over plain data can't provide cheaply.
