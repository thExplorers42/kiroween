# Design Document

## Overview

Two pure modules, no I/O, no clock. Callers pass `now` and the inputs.

- `lib/elder.ts` exports `elderView(input)`, `TAKEN_HOLD_MS` (6000) and the types `ElderInput`, `ElderView`, `ElderScene`, `BigAction`. It replaces the removed `lib/stage.ts`.
- `lib/day.ts` exports `dayItems(status, events, tz)` and the types `DayItem`, `DayKind`. It reads `HouseStatus` (from `computeStatus` in `lib/status.ts`) and the same events, so the strip and the status always agree.

Neither module stores anything. Both only read event kinds and counts that `privacy.md` allows.

## elderView

Two layers decide the output.

1. The big button depends only on knock, dose and talk state (requirement 1). It never depends on animation inputs.
2. The scene is chosen by the first matching rule in a fixed order (requirement 5).

```mermaid
stateDiagram-v2
    [*] --> asleep: not awake and not waking
    asleep --> waking: tap (waking)
    waking --> Awake: wake moment ends (awake)
    state Awake {
        [*] --> greeting: greeting
        [*] --> knock: knocking
        [*] --> messages: playingMessages
        [*] --> taken: takenAt within 6 s, no dose due or missed
        [*] --> missed: missed
        [*] --> due: due
        [*] --> quiet: quiet
        [*] --> idle: nothing applies
    }
    note right of Awake
        Scene order, first match wins:
        greeting, knock, messages, taken,
        missed, due, quiet, idle.
        Big button: knock gives fine,
        due or missed gives took,
        otherwise talk.
    end note
```

| Scene | pose | mood | plate | Notes |
| --- | --- | --- | --- | --- |
| asleep | idle | asleep | dusk | big `wake` |
| waking | wave | happy | day | big `wake`, wins over everything else |
| greeting | wave | happy | day | |
| knock | wave | happy | day | big `fine` |
| messages | idle | happy | day | |
| taken | wave | happy | day | lasts `TAKEN_HOLD_MS`, not while due or missed |
| missed | idle | worried | dusk | big `took`, no frightening content |
| due | wave | happy | day | big `took` |
| quiet | idle | worried | day | |
| idle | idle | happy | day | big `talk` |

The device never shows the family-side escalation (elder-ux and design system). `worried` is a face and a dusk plate only.

## dayItems

1. Keep events whose local date (household `tz`) is `status.today`, whose time parses, and that are at most 5 minutes after `status.now`. Sort by time, then id.
2. Add one first-sign ticket: the earlier of the first `wake` and the first voice (seconds above 0) or `chat`. Kind is `wake` or `voice`.
3. Walk the events. `chat` events merge into the previous chat ticket when less than 20 minutes after the previous chat (chained), summing a duration of at least 10 per chat. Other kinds map one to one: `message_played` to `message`, `knock`, `knock_answered`, `help`.
4. Add one dose ticket per `status.slots` entry. Pinned at `dueAt` until taken, then at `takenAt`. `future` is true only for `upcoming`.
5. Sort by `at`, ties by `key`.

## Testing

`tests/elder.test.ts` and `tests/day.test.ts` use `node:test` and `node:assert/strict`, with the house, meds, `ev` and `at` helpers from `tests/status.test.ts`. Each acceptance criterion maps to at least one test named with its requirement number.

## Decisions

- The Taken_Beat boundary is exclusive at `TAKEN_HOLD_MS`.
- The merged chat `detail` is a count of seconds as a string (10 per chat at minimum). Requirement 7.2 keeps this wording neutral. The `DayItem` comment says "minutes talked", which does not match the code; this is a known documentation mismatch recorded in task 6.
