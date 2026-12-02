---
inclusion: fileMatch
fileMatchPattern: ["api/**/*.js", "js/group.js", "tests/**/*.js", "dev-server.mjs"]
---
# Group-room protocol (client <-> api/room.js)

One endpoint, `/api/room`. JSON in, JSON out. Errors: `{ "error": "<code>", "message": "<plain words>" }`
with 400 (bad input), 403 (bad token / not allowed), 404 (no such room), 409 (full / wrong phase / not started), 429 (too fast).

## Requests
- `POST /api/room {action:"create", minutes}` -> 201 `{code, token, seat:1, state}`. `minutes` in {10,20,80}, default 20.
- `POST /api/room {action:"join", code}` -> 200 `{code, token, seat, state}`. Only in `lobby`; 409 `full` at 8 seats, 409 `started` after.
- `GET /api/room?code=ABCD&token=T` -> 200 `{state}`. Token optional (spectator view without `you`).
- `POST /api/room {action, code, token, ...}` -> 200 `{state}` for:
  - `start` (host = seat 1, lobby only, needs >= 2 seats unless `solo:true` is passed for tests)
  - `say {text}` 1..240 chars after trimming; only seats with status `in`; phases `sitting`/`return`; max 1 per 700 ms per seat (429 `slow`)
  - `spoil` | `leave` | `speak {to:"invigilator"|"guard"}` -> seat status `spoiled` | `left` | `spoke`
  - `lens {toSeat}` holder only; target must be `in`
  - `answer {answer:"no"|"question"|"time"}` only in `return`; `no` -> `passed`, else `failed`
  - `ping` keeps `lastSeen` fresh
  - `say`, `spoil`, `leave`, `speak` and `lens` during `briefing` -> 409 `not_started` ("The clock has not started yet."); in `lobby` they stay 409 `wrong_phase`; `answer` outside `return` stays `wrong_phase`

## Timing (server clock is the only clock)
- `briefing` lasts 40 s after `start` (each client plays the invigilator's rules locally).
- `sitting` starts at `startAt`; real length `D = minutes*60_000` ms; game clock shown = 4800 s scaled:
  `clock = max(0, round(4800 * (1 - (now - startAt) / D)))` seconds.
- `return` (invigilator back, asks "Any questions?") from `returnAt = startAt + D*75/80` until `endsAt = startAt + D`.
- At `endsAt` every `in` seat becomes `timeout`; phase `ended`. Also `ended` early when no seat is `in`.
- Phase is derived from time on every read and write (no cron).

## State returned
```
{ code, phase, now, minutes, startAt, returnAt, endsAt, clock,
  seats: [{seat, alias, status, here, host}],   // here = lastSeen within 15 s
  lensSeat, messages: [{id, seat, text, at}],   // last 120
  events: [{id, kind, seat, at}],                // status changes, lens passes, start, return, end
  you?: {seat, status, fragment, hasLens, answer} }
```
Never return any token, or any seat's fragment except the caller's own. `misleading` is never sent.
Rooms expire 6 h after creation. Codes: 4 letters from `ABCDEFGHJKLMNPQRSTUVWXYZ`.
