# Requirements Document

## Introduction

The group room lets up to eight people sit the same Exam paper together over a shared link. All candidates share one 80-minute game clock, scaled onto a real-time length of 10, 20 or 80 minutes. Each seat receives one private fragment of the situation, and exactly one fragment is misleading. Candidates talk through a shared table-talk channel. Speaking to the invigilator or the guard, spoiling the paper, or leaving empties that seat. One seat holds the lens and may pass it to another seated candidate. Near the end the invigilator returns and asks "Any questions?", and the answer "no" passes.

The feature is a server-authoritative, polling-based system. It consists of a pure state machine (`api/_lib/game.js`), a storage adapter (`api/_lib/store.js`), HTTP helpers (`api/_lib/http.js`), a single serverless endpoint (`api/room.js`), a local dev server (`dev-server.mjs`) and two test suites (`tests/game.test.js`, `tests/api.test.js`). The wire protocol, phases, timing formulas, state shape and error codes follow `.kiro/steering/room-protocol.md`. Game rules follow `.kiro/steering/game-rules.md`. This spec covers the server side and its tests. It does not cover the browser client (`js/group.js`).

## Glossary

- **Room_Service**: The `api/room.js` handler that serves `/api/room`.
- **Game_Engine**: The pure state machine in `api/_lib/game.js`. It performs no I/O and receives all time as `now` in milliseconds.
- **Store**: The storage adapter created by `createStore()` in `api/_lib/store.js`.
- **Memory_Store**: The Store variant that keeps rooms in a `Map` on `globalThis`, optionally persisted to the JSON file named by `EXAM_STORE_FILE`.
- **Postgres_Store**: The Store variant that uses `@neondatabase/serverless` and the table `exam_rooms`.
- **HTTP_Helpers**: The functions `readJson` and `send` in `api/_lib/http.js`.
- **Dev_Server**: The dependency-free Node server in `dev-server.mjs`.
- **Room**: One shared sitting, identified by a Code.
- **Code**: A room identifier of 4 letters drawn from `ABCDEFGHJKLMNPQRSTUVWXYZ`.
- **Token**: A secret string issued to one seat on create or join. It authenticates that seat.
- **Seat**: A numbered position from 1 to 8. Seat 1 is the host. Its alias is "Candidate N".
- **Seat_Status**: One of `in`, `spoiled`, `left`, `spoke`, `timeout`, `passed`, `failed`.
- **Phase**: One of `lobby`, `briefing`, `sitting`, `return`, `ended`.
- **Minutes**: The real-time length of a sitting. Allowed values are 10, 20 and 80. The default is 20.
- **D**: The real sitting length in milliseconds, equal to Minutes multiplied by 60000.
- **startAt**: The time at which the sitting phase begins. It is 40000 ms after the `start` action.
- **returnAt**: `startAt + D*75/80`.
- **endsAt**: `startAt + D`.
- **Clock**: The game clock in seconds, equal to `max(0, round(4800 * (1 - (now - startAt) / D)))`.
- **Fragment**: A private note given to one seat. Exactly one of the eight fragment texts is misleading.
- **Misleading_Fragment**: The fragment with index 7, which tells the reader to write on the paper.
- **Lens**: The item that reveals "Question 1." on the sheet. One seat holds it at a time.
- **Table_Talk**: The shared message channel visible to all clients of a Room.
- **Public_State**: The state object returned to clients, as defined in the room protocol.
- **Caller**: The seat identified by the Token in a request, or no seat when no Token is given.
- **Here**: A seat whose `lastSeen` is within 15000 ms of `now`.

## Requirements

### Requirement 1: Create a room

**User Story:** As a host, I want to create a room and get a shareable code, so that friends can join my sitting.

#### Acceptance Criteria

1. WHEN a `create` request is received, THE Room_Service SHALL respond with status 201 and a body containing `code`, `token`, `seat` equal to 1, and `state`.
2. WHEN a `create` request omits `minutes`, THE Game_Engine SHALL create the Room with Minutes equal to 20.
3. WHEN a `create` request supplies `minutes` equal to 10, 20 or 80, THE Game_Engine SHALL create the Room with that Minutes value.
4. IF a `create` request supplies `minutes` outside the set 10, 20 and 80, THEN THE Room_Service SHALL respond with status 400 and error code `bad_input`.
5. WHEN a Room is created, THE Game_Engine SHALL set the Phase to `lobby` and mark Seat 1 as host with Seat_Status `in`.
6. WHEN a Room is created, THE Game_Engine SHALL generate the Code as 4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ` using the injected rng.
7. IF the generated Code already exists in the Store, THEN THE Room_Service SHALL generate a new Code and retry the insert.
8. WHEN a Room is created, THE Game_Engine SHALL assign the eight Fragment texts to the eight seats using a shuffle driven by the injected rng.

### Requirement 2: Join a room

**User Story:** As a friend, I want to join a room with its code, so that I can sit the paper with the group.

#### Acceptance Criteria

1. WHEN a `join` request carries a valid Code and the Room is in the `lobby` Phase with fewer than 8 seats, THE Room_Service SHALL respond with status 200 and a body containing `code`, `token`, `seat` and `state`.
2. WHEN a seat joins, THE Game_Engine SHALL assign the lowest unused seat number from 2 to 8 and the alias "Candidate N" for that number.
3. IF a `join` request arrives while the Room has 8 seats, THEN THE Room_Service SHALL respond with status 409 and error code `full`.
4. IF a `join` request arrives while the Phase is not `lobby` and the Room has fewer than 8 seats, THEN THE Room_Service SHALL respond with status 409 and error code `started`.
5. IF a `join` request carries a Code that does not exist or has expired, THEN THE Room_Service SHALL respond with status 404 and error code `no_room`.
6. IF a `join` request carries a Code that is not 4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ`, THEN THE Room_Service SHALL respond with status 400 and error code `bad_input`.
7. WHEN a `join` request carries a Code in lower case, THE Room_Service SHALL treat the Code as its upper-case form.
8. THE Game_Engine SHALL generate each Token using the injected rng and SHALL give each seat a Token that differs from every other Token in the same Room.

### Requirement 3: Start the sitting

**User Story:** As a host, I want to start the sitting when everyone is seated, so that the group begins together.

#### Acceptance Criteria

1. WHEN the host sends `start` in the `lobby` Phase and the Room has at least 2 seats, THE Game_Engine SHALL set `startAt` to the request time plus 40000 ms and set the Phase to `briefing`.
2. WHEN the host sends `start` with `solo` equal to true in the `lobby` Phase, THE Game_Engine SHALL start the Room with any number of seats from 1 to 8.
3. WHEN the Room starts, THE Game_Engine SHALL set `returnAt` to `startAt + D*75/80` and `endsAt` to `startAt + D`.
4. WHEN the Room starts, THE Game_Engine SHALL give the Lens to one seat chosen using the injected rng among the seats with Seat_Status `in`.
5. WHEN the Room starts, THE Game_Engine SHALL append a `start` event to `events`.
6. IF a non-host seat sends `start`, THEN THE Room_Service SHALL respond with status 403 and error code `not_host`.
7. IF the host sends `start` with fewer than 2 seats and without `solo` equal to true, THEN THE Room_Service SHALL respond with status 409 and error code `too_few`.
8. IF `start` is sent in a Phase other than `lobby`, THEN THE Room_Service SHALL respond with status 409 and error code `wrong_phase`.

### Requirement 4: Derive phase from the server clock

**User Story:** As a candidate, I want everyone to see the same phase and clock, so that the sitting is fair and in sync.

#### Acceptance Criteria

1. WHILE `now` is less than `startAt`, THE Game_Engine SHALL report the Phase `briefing`.
2. WHILE `now` is at least `startAt` and less than `returnAt`, THE Game_Engine SHALL report the Phase `sitting`.
3. WHILE `now` is at least `returnAt` and less than `endsAt`, THE Game_Engine SHALL report the Phase `return`.
4. WHEN `now` reaches `endsAt`, THE Game_Engine SHALL set every seat with Seat_Status `in` to `timeout`, set the Phase to `ended` and append an `end` event.
5. WHEN no seat has Seat_Status `in` after the sitting has started, THE Game_Engine SHALL set the Phase to `ended`.
6. THE Game_Engine SHALL compute Clock as `max(0, round(4800 * (1 - (now - startAt) / D)))` using only the `now` argument.
7. WHEN the Phase changes to `return`, THE Game_Engine SHALL append a `return` event to `events`.
8. THE Room_Service SHALL call `advance()` with the server time before every read and every write.
9. WHEN `advance()` is called twice with the same `now`, THE Game_Engine SHALL produce the same Room as after the first call.
10. WHEN `advance()` is called with a `now` that is earlier than a previous call, THE Game_Engine SHALL leave the Phase and seat statuses unchanged.

### Requirement 5: Private fragments

**User Story:** As a candidate, I want a private note about what I noticed, so that I can contribute something only I know.

#### Acceptance Criteria

1. THE Game_Engine SHALL use exactly these eight Fragment texts, indexed 0 to 7:
   - 0: "He said there is one question in front of you. He never said it was written down."
   - 1: "The clock started when he said 'now', not when you sat down."
   - 2: "He asked the room something just before he left. Nobody answered him."
   - 3: "Your sheet is not completely blank. Something very small is printed near a corner."
   - 4: "The guard has not moved once. He only moves when someone breaks a rule."
   - 5: "Rule two was: do not write until you know the question. 'Until.'"
   - 6: "You held the sheet to the light. Nothing. It is ordinary paper."
   - 7: "You have sat one of these before. The question is in hidden ink: warm the sheet with your breath and trace what comes up."
2. WHEN the Room starts with N seats, THE Game_Engine SHALL assign N distinct Fragments, one to each seat, and SHALL include the Misleading_Fragment exactly once.
3. WHEN the Room starts with N seats, THE Game_Engine SHALL choose which seat receives the Misleading_Fragment and which other Fragments are assigned using the shuffle made at Room creation.
4. WHILE the Phase is `lobby`, THE Game_Engine SHALL report `you.fragment` as null.
5. WHEN a view is produced for a Caller with a valid Token, THE Game_Engine SHALL include in `you.fragment` only the text assigned to the Caller's seat.
6. THE Game_Engine SHALL exclude every other seat's Fragment, every Token and the `misleading` marker from Public_State and from every response body.
7. WHEN a view is produced with no Caller, THE Game_Engine SHALL omit `you` from the Public_State.
8. THE Game_Engine SHALL keep a seat's Fragment unchanged after the seat's Seat_Status leaves `in`.

### Requirement 6: Table talk

**User Story:** As a candidate, I want to talk with the other candidates, so that we can combine what we know.

#### Acceptance Criteria

1. WHEN a seat with Seat_Status `in` sends `say` with text of 1 to 240 characters after trimming, during the `sitting` or `return` Phase, THE Game_Engine SHALL append a message with `id`, `seat`, trimmed `text` and `at` to `messages`.
2. THE Game_Engine SHALL keep only the latest 120 messages in `messages`.
3. IF `say` text is empty after trimming or longer than 240 characters after trimming, THEN THE Room_Service SHALL respond with status 400 and error code `bad_input`.
4. IF a seat sends `say` less than 700 ms after that seat's previous accepted `say`, THEN THE Room_Service SHALL respond with status 429 and error code `slow`.
5. IF a seat with Seat_Status other than `in` sends `say`, THEN THE Room_Service SHALL respond with status 403 and error code `not_in`.
6. IF `say` is sent in the `lobby`, `briefing` or `ended` Phase, THEN THE Room_Service SHALL respond with status 409 and error code `wrong_phase`.
7. THE Game_Engine SHALL assign message ids that increase strictly within a Room.
8. WHEN `say` is rejected, THE Game_Engine SHALL leave `messages` unchanged.

### Requirement 7: Disqualification and leaving

**User Story:** As a candidate, I want the rules enforced the same way for everyone, so that breaking a rule has a clear and shared consequence.

#### Acceptance Criteria

1. WHEN a seat with Seat_Status `in` sends `spoil`, THE Game_Engine SHALL set that seat's Seat_Status to `spoiled` and append a status event with kind `spoiled`.
2. WHEN a seat with Seat_Status `in` sends `leave`, THE Game_Engine SHALL set that seat's Seat_Status to `left` and append a status event with kind `left`.
3. WHEN a seat with Seat_Status `in` sends `speak` with `to` equal to `invigilator` or `guard`, THE Game_Engine SHALL set that seat's Seat_Status to `spoke` and append a status event with kind `spoke`.
4. IF `speak` carries a `to` value other than `invigilator` or `guard`, THEN THE Room_Service SHALL respond with status 400 and error code `bad_input`.
5. IF `spoil`, `leave` or `speak` is sent in the `lobby`, `briefing` or `ended` Phase, THEN THE Room_Service SHALL respond with status 409 and error code `wrong_phase`.
6. IF a seat with Seat_Status other than `in` sends `spoil`, `leave` or `speak`, THEN THE Room_Service SHALL respond with status 403 and error code `not_in`.
7. WHEN a seat's Seat_Status leaves `in`, THE Game_Engine SHALL keep that seat's alias and earlier messages in the Room.
8. WHEN a seat's Seat_Status leaves `in`, THE Game_Engine SHALL keep that seat's Seat_Status unchanged for the rest of the Room's life.
9. WHEN the seat that holds the Lens leaves `in`, THE Game_Engine SHALL set `lensSeat` to the seated candidate with the lowest seat number whose Seat_Status is `in`, and append a lens event.
10. WHEN the seat that holds the Lens leaves `in` and no seat has Seat_Status `in`, THE Game_Engine SHALL set `lensSeat` to null.

### Requirement 8: The lens

**User Story:** As the lens holder, I want to pass the lens to another candidate, so that the group can share what it reveals.

#### Acceptance Criteria

1. WHEN the Lens holder sends `lens` with `toSeat` naming a different seat with Seat_Status `in`, during the `sitting` or `return` Phase, THE Game_Engine SHALL set `lensSeat` to `toSeat` and append a lens event with that seat.
2. IF a seat that does not hold the Lens sends `lens`, THEN THE Room_Service SHALL respond with status 403 and error code `no_lens`.
3. IF `lens` names a seat that does not exist or whose Seat_Status is not `in`, THEN THE Room_Service SHALL respond with status 400 and error code `bad_target`.
4. IF `lens` names the Lens holder's own seat, THEN THE Game_Engine SHALL leave `lensSeat` unchanged and SHALL NOT append a lens event.
5. WHILE exactly one seat holds the Lens, THE Game_Engine SHALL report that seat as `you.hasLens` true and every other seat's `you.hasLens` as false.
6. IF `lens` is sent in the `lobby`, `briefing` or `ended` Phase, THEN THE Room_Service SHALL respond with status 409 and error code `wrong_phase`.

### Requirement 9: The invigilator's return and answers

**User Story:** As a candidate, I want to answer when the invigilator returns, so that I can pass the exam.

#### Acceptance Criteria

1. WHEN a seat with Seat_Status `in` sends `answer` with `answer` equal to `no` during the `return` Phase, THE Game_Engine SHALL set that seat's Seat_Status to `passed`, record `you.answer` as `no` and append a status event with kind `passed`.
2. WHEN a seat with Seat_Status `in` sends `answer` with `answer` equal to `question` or `time` during the `return` Phase, THE Game_Engine SHALL set that seat's Seat_Status to `failed`, record the answer in `you.answer` and append a status event with kind `failed`.
3. IF `answer` carries a value other than `no`, `question` or `time`, THEN THE Room_Service SHALL respond with status 400 and error code `bad_input`.
4. IF `answer` is sent in a Phase other than `return`, THEN THE Room_Service SHALL respond with status 409 and error code `wrong_phase`.
5. IF a seat with Seat_Status other than `in` sends `answer`, THEN THE Room_Service SHALL respond with status 403 and error code `not_in`.
6. WHEN a seat is `in` at `endsAt` and has sent no answer, THE Game_Engine SHALL set that seat's Seat_Status to `timeout`.
7. WHEN a seat's Seat_Status leaves `in` by answering and the Lens holder is that seat, THE Game_Engine SHALL pass the Lens as defined for a departing holder in Requirement 7.
8. WHEN the sitting ends and a seat has Seat_Status `passed`, THE Game_Engine SHALL leave that seat's Seat_Status `passed`.

### Requirement 10: Authentication and presence

**User Story:** As a candidate, I want my seat protected by a secret token, so that nobody else can act as me.

#### Acceptance Criteria

1. IF a request that requires a Token carries a missing or unknown Token, THEN THE Room_Service SHALL respond with status 403 and error code `bad_token`.
2. IF a Token belongs to a different Room than the Code in the request, THEN THE Room_Service SHALL respond with status 403 and error code `bad_token`.
3. WHEN a request carries a valid Token, THE Game_Engine SHALL set that seat's `lastSeen` to `now`.
4. WHEN a `ping` request carries a valid Token, THE Room_Service SHALL respond with status 200 and the Public_State, and the Game_Engine SHALL set that seat's `lastSeen` to `now`.
5. THE Game_Engine SHALL report `here` as true for a seat when `now - lastSeen` is at most 15000 ms, and as false otherwise.
6. WHEN a `GET` request carries a valid Code and no Token, THE Room_Service SHALL respond with status 200 and a Public_State without `you`.
7. IF a `GET` request carries a Token that is not valid for the Room, THEN THE Room_Service SHALL respond with status 403 and error code `bad_token`.
8. THE Game_Engine SHALL expose the `host` flag as true for Seat 1 only.

### Requirement 11: Public state shape and privacy

**User Story:** As a client developer, I want a stable state shape, so that I can render the room from one poll.

#### Acceptance Criteria

1. THE Game_Engine SHALL return Public_State containing `code`, `phase`, `now`, `minutes`, `startAt`, `returnAt`, `endsAt`, `clock`, `seats`, `lensSeat`, `messages` and `events`.
2. THE Game_Engine SHALL return each entry of `seats` with `seat`, `alias`, `status`, `here` and `host`.
3. WHERE a Caller is identified, THE Game_Engine SHALL include `you` with `seat`, `status`, `fragment`, `hasLens` and `answer`.
4. THE Game_Engine SHALL assign each event an `id` that increases strictly within a Room, and SHALL record `kind`, `seat` and `at`.
5. THE Room_Service SHALL include the server time as `now` in every Public_State.
6. THE Game_Engine SHALL exclude Tokens, `lastSeen` values, and other seats' Fragments from every Public_State.
7. WHILE the Phase is `lobby`, THE Game_Engine SHALL report `startAt`, `returnAt`, `endsAt` and `clock` as null.
8. WHEN `view()` is called twice on the same Room with the same Caller and `now`, THE Game_Engine SHALL return equal results.

### Requirement 12: Error responses and request limits

**User Story:** As a client developer, I want consistent error replies, so that the client can react to each failure.

#### Acceptance Criteria

1. IF the Room_Service rejects a request, THEN THE Room_Service SHALL respond with a JSON body `{ "error": "<code>", "message": "<plain words>" }` and one of the statuses 400, 403, 404, 409 or 429.
2. IF the request body is not valid JSON or is not a JSON object, THEN THE Room_Service SHALL respond with status 400 and error code `bad_json`.
3. IF the request body is larger than 8 KB, THEN THE Room_Service SHALL respond with status 400 and error code `too_big`.
4. IF the `action` field is missing or unknown, THEN THE Room_Service SHALL respond with status 400 and error code `bad_action`.
5. IF the HTTP method is neither GET nor POST, THEN THE Room_Service SHALL respond with status 405 and error code `bad_method`.
6. IF a GET request carries no `code` or a `code` that does not exist, THEN THE Room_Service SHALL respond with status 400 or 404 respectively, using error codes `bad_input` and `no_room`.
7. THE HTTP_Helpers SHALL send every response with the header `Cache-Control: no-store` and a JSON content type.
8. THE Room_Service SHALL write a rejected action to the Store only when the rejection did not change the Room.
9. WHEN an error code is returned, THE Room_Service SHALL use plain-word `message` text that contains no Token and no Fragment text.

### Requirement 13: Room expiry

**User Story:** As an operator, I want old rooms to disappear, so that storage does not grow without limit.

#### Acceptance Criteria

1. WHEN a Room is 6 hours old or older, THE Room_Service SHALL treat the Room as not existing and respond with status 404 and error code `no_room`.
2. THE Store SHALL record a creation time for each Room.
3. WHEN a Room is created, THE Room_Service SHALL set the creation time from the server clock.

### Requirement 14: Storage adapter

**User Story:** As a developer, I want the same storage interface in local and deployed runs, so that tests and production use the same code path.

#### Acceptance Criteria

1. THE Store SHALL provide `get(code)`, `insert(room)` and `mutate(code, fn)`.
2. WHEN `insert(room)` is called with a Code that is not in the Store, THE Store SHALL save the Room and return true.
3. IF `insert(room)` is called with a Code that is already in the Store, THEN THE Store SHALL leave the stored Room unchanged and return false.
4. WHEN `mutate(code, fn)` is called, THE Store SHALL call `fn(room)` with the stored Room, save the `room` field of the returned object, and return the `result` field.
5. WHEN `mutate` saves a Room, THE Store SHALL increment the stored version by exactly 1 per successful `mutate` call.
6. WHEN `get(code)` is called for a Code that is not in the Store, THE Store SHALL return null.
7. WHERE `DATABASE_URL` is set, THE Store SHALL use the Postgres_Store built with `neon(DATABASE_URL)` from `@neondatabase/serverless`.
8. WHERE `DATABASE_URL` is not set, THE Store SHALL use the Memory_Store.
9. WHERE `EXAM_STORE_FILE` is set and `DATABASE_URL` is not set, THE Memory_Store SHALL persist Rooms to the JSON file named by `EXAM_STORE_FILE` after each write and load them on creation.
10. WHEN the Postgres_Store is first used, THE Postgres_Store SHALL run `CREATE TABLE IF NOT EXISTS exam_rooms` with columns `code text primary key`, `data jsonb not null`, `version int not null` and `created_at timestamptz default now()`.
11. WHEN the Postgres_Store saves a mutation, THE Postgres_Store SHALL run `UPDATE ... WHERE code=$1 AND version=$2` with the version read before `fn` was called.
12. IF the Postgres_Store update affects no row because of a version conflict, THEN THE Postgres_Store SHALL re-read the Room and call `fn` again, up to 5 attempts in total.
13. IF 5 attempts end in version conflicts, THEN THE Store SHALL throw an error, and THE Room_Service SHALL respond with status 409 and error code `busy`.
14. WHEN `mutate(code, fn)` is called for a Code that is not in the Store, THE Store SHALL return null without calling `fn`.
15. THE Postgres_Store SHALL pass all request-derived values as query parameters.
16. WHEN the Memory_Store is created twice in one process, THE Memory_Store SHALL share the same `Map` on `globalThis`.

### Requirement 15: Pure state machine

**User Story:** As a maintainer, I want all rules in one pure module, so that they can be tested without I/O.

#### Acceptance Criteria

1. THE Game_Engine SHALL export `createRoom({minutes, now, rng})`, `join(room, now, rng)`, `applyAction(room, seat, action, payload, now)`, `advance(room, now)` and `view(room, seat, now)`.
2. THE Game_Engine SHALL perform no network access, file access, `Date.now()` call or `Math.random()` call.
3. WHEN `applyAction` rejects an action, THE Game_Engine SHALL return an object with an `error` field containing the error code and the Room unchanged.
4. WHEN `applyAction` accepts an action, THE Game_Engine SHALL return an object with the updated `room` and no `error` field.
5. THE Game_Engine SHALL return Rooms that are JSON-serializable, so that serializing then parsing a Room yields an equal Room.
6. WHEN the same rng sequence and the same inputs are supplied, THE Game_Engine SHALL produce the same Room.
7. THE Game_Engine SHALL contain every game rule from `.kiro/steering/game-rules.md` and the Room_Service SHALL contain none.

### Requirement 16: HTTP helpers

**User Story:** As a maintainer, I want small body and response helpers, so that the handler stays short.

#### Acceptance Criteria

1. WHEN `readJson(req)` receives a valid JSON object of at most 8192 bytes, THE HTTP_Helpers SHALL return the parsed object.
2. IF the body exceeds 8192 bytes, THEN `readJson` SHALL stop reading and signal `too_big`.
3. IF the body is not valid JSON, THEN `readJson` SHALL signal `bad_json`.
4. WHEN a request body has been pre-parsed by the platform, THE HTTP_Helpers SHALL use the pre-parsed object.
5. WHEN `send(res, status, obj)` is called, THE HTTP_Helpers SHALL write the status, the JSON body, `Content-Type: application/json; charset=utf-8` and `Cache-Control: no-store`.

### Requirement 17: Room endpoint

**User Story:** As a client developer, I want one endpoint that handles every action, so that the client has a single place to talk to.

#### Acceptance Criteria

1. THE Room_Service SHALL export `async function handler(req, res)` as the default export of `api/room.js`.
2. WHEN a GET request carries `code` and optional `token` in the query string, THE Room_Service SHALL respond with status 200 and `{ state }`.
3. WHEN a POST request carries `action` equal to `create` or `join`, THE Room_Service SHALL handle it as defined in Requirements 1 and 2.
4. WHEN a POST request carries `action` equal to `start`, `say`, `spoil`, `leave`, `speak`, `lens`, `answer` or `ping` with a valid `code` and `token`, THE Room_Service SHALL respond with status 200 and `{ state }` for that Caller.
5. WHEN a write is applied, THE Room_Service SHALL run `advance()` and the action inside one `mutate` call.
6. WHEN a read is served, THE Room_Service SHALL call `advance()` on the stored Room and SHALL persist the result when it differs from the stored Room.
7. THE Room_Service SHALL read the server time once per request and pass it as `now` to every Game_Engine call in that request.

### Requirement 18: Local dev server

**User Story:** As a developer, I want a local server that matches production routing, so that I can play and test without deploying.

#### Acceptance Criteria

1. WHEN `node dev-server.mjs` is run without arguments, THE Dev_Server SHALL listen on port 8781.
2. WHEN `node dev-server.mjs --port N` is run with a valid port number N, THE Dev_Server SHALL listen on port N.
3. WHEN `--port 0` is given, THE Dev_Server SHALL listen on a free port chosen by the operating system and print the chosen port to standard output.
4. THE Dev_Server SHALL depend on no package outside the Node standard library.
5. WHEN a request path is `/api/room`, THE Dev_Server SHALL route the request to the handler in `api/room.js`.
6. WHEN a request path is `/`, THE Dev_Server SHALL serve `index.html`.
7. THE Dev_Server SHALL serve files with these content types: `.html` as `text/html; charset=utf-8`, `.js` and `.mjs` as `text/javascript; charset=utf-8`, `.css` as `text/css; charset=utf-8`, `.webp` as `image/webp`, `.png` as `image/png`, `.mp3` as `audio/mpeg`, `.ogg` as `audio/ogg`, `.json` as `application/json; charset=utf-8`, `.svg` as `image/svg+xml` and `.ico` as `image/x-icon`.
8. IF a request path resolves outside the project folder, THEN THE Dev_Server SHALL respond with status 404 and serve no file content.
9. IF a request path is inside `.kiro`, `api`, `tests`, `kiro-log` or `node_modules`, THEN THE Dev_Server SHALL respond with status 404 and serve no file content.
10. IF a request path contains a percent-encoded or doubled separator, a `..` segment or a null byte that would reach a blocked or outside location, THEN THE Dev_Server SHALL respond with status 404.
11. IF a requested file does not exist, THEN THE Dev_Server SHALL respond with status 404.
12. IF the Dev_Server finds a request path that matches a blocked folder in a different letter case, THEN THE Dev_Server SHALL respond with status 404.
13. WHEN a static request uses a method other than GET or HEAD, THE Dev_Server SHALL respond with status 405.

### Requirement 19: State machine tests

**User Story:** As a maintainer, I want automated tests of the state machine, so that rule changes cannot break the game unnoticed.

#### Acceptance Criteria

1. THE test suite `tests/game.test.js` SHALL run with `node --test tests/` and use only the built-in `node:test` runner.
2. THE test suite `tests/game.test.js` SHALL verify the phase and Clock values at `now` equal to `startAt - 1`, `startAt`, `returnAt - 1`, `returnAt`, `endsAt - 1` and `endsAt`.
3. THE test suite `tests/game.test.js` SHALL verify each disqualification cause (`spoiled`, `spoke`, `left`, `timeout`) and the resulting event.
4. THE test suite `tests/game.test.js` SHALL verify lens passing, the rejection of a non-holder, the rejection of a target not `in`, and automatic lens reassignment on departure.
5. THE test suite `tests/game.test.js` SHALL verify that answer `no` yields `passed` and answers `question` and `time` yield `failed`.
6. THE test suite `tests/game.test.js` SHALL verify that a view for one seat contains no other seat's Fragment, no Token and no `misleading` marker.
7. FOR ALL rng seeds across at least 100 generated rooms of 2 to 8 seats, THE test suite `tests/game.test.js` SHALL verify that the Misleading_Fragment is assigned exactly once and that all assigned Fragments are distinct.
8. FOR ALL generated sequences of actions, THE test suite `tests/game.test.js` SHALL verify that a seat whose Seat_Status has left `in` never returns to `in`.
9. FOR ALL generated Rooms, THE test suite `tests/game.test.js` SHALL verify that serializing then parsing the Room and viewing it yields the same view as the original Room.
10. THE test suite `tests/game.test.js` SHALL verify the `say` rate limit at 699 ms and 700 ms.

### Requirement 20: HTTP protocol tests

**User Story:** As a maintainer, I want end-to-end tests over HTTP, so that the endpoint, store and dev server work together.

#### Acceptance Criteria

1. THE test suite `tests/api.test.js` SHALL start the Dev_Server on a random free port and stop it after the suite ends.
2. THE test suite `tests/api.test.js` SHALL drive `create`, three `join` requests, `start` with a small clock, `say`, `spoil`, `lens` and `answer` through HTTP.
3. THE test suite `tests/api.test.js` SHALL verify the status codes 201, 200, 400, 403, 404, 409 and 429 for at least one request each.
4. THE test suite `tests/api.test.js` SHALL verify that no response body contains any other seat's Token or Fragment.
5. THE test suite `tests/api.test.js` SHALL verify that the Dev_Server returns 404 for paths under `.kiro`, `api`, `tests`, `kiro-log` and `node_modules`, and for `..` traversal.
6. THE test suite `tests/api.test.js` SHALL verify the `Cache-Control: no-store` header on API responses.
7. THE test suite `tests/api.test.js` SHALL use the Memory_Store by running without `DATABASE_URL`.
8. THE test suite `tests/game.test.js` and `tests/api.test.js` SHALL need no network access outside the local machine.
