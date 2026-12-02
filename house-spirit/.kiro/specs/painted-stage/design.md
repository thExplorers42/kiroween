# Design Document

## Overview

`lib/stage.ts` holds one pure function, `stageView(input) -> view`, plus `lcdText`. A React component (not part of this spec's first pass) maps the view to: a plate image, a Hob sprite pose with a code-drawn face, a darkness layer with a radial spotlight at `spot` and opacity `dim`, and the LCD text. The component holds no scene logic.

## Architecture

```mermaid
flowchart LR
  S[Household status<br/>slots, alerts, knock, messages] --> I[StageInput]
  C[Device session<br/>awake, waking, greeting, takenAt, now] --> I
  I --> F[stageView]
  F --> V[StageView]
  V --> R[Stage component renders]
```

## State diagram

States are scenes. Transitions are evaluated top to bottom on every input, so the diagram shows priority rather than a history.

```mermaid
stateDiagram-v2
  [*] --> Asleep
  state Asleep {
    [*] --> night
    night --> quiet: quiet
    night --> missed_asleep: missed
    quiet --> missed_asleep: missed
  }
  Asleep --> waking: waking
  waking --> Awake: waking ends, awake
  state Awake {
    [*] --> greeting: greeting
    greeting --> knock: knocking
    knock --> messages: playingMessages
    messages --> taken: takenAt within 6 s, not due, not missed
    taken --> missed: missed
    missed --> reminder: due
    reminder --> idle: nothing pending
    idle --> idle
  }
  Awake --> Asleep: session ends
```

Priority inside Awake: greeting, knock, messages, taken (hold), missed, reminder, idle.

## Components and interfaces

The exact API is in `lib/stage.ts`:

- Types: `Scene`, `Plate`, `Pose`, `LcdMode`, `Spot`, `StageInput`, `StageView`.
- Constants: `TAKEN_HOLD_MS = 6000`; `SPOTS` with `machine`, `hob`, `reminder`, `light`.
- `stageView(i: StageInput): StageView`.
- `lcdText(mode, clock, tick, unplayed): string`.

## Decisions

| Case | Plate | dim | lampOn |
| --- | --- | --- | --- |
| Asleep, nothing wrong | night | 0.78 | false |
| Asleep, missed or quiet | missed | 0.84 | false |
| Waking | day | 0.3 | true |
| Awake, no missed dose | day | 0.3 | true |
| Awake, missed dose | missed | 0.62 | false |
| Taken hold | day | 0.3 | true |

- Quiet only affects the asleep house. An awake elder is clearly there, so dimming would be wrong.
- The taken hold yields to due and missed, so a second pending dose is never hidden behind a celebration. It sits below greeting, knock and messages because those need an answer or are speech in progress.
- `SPOTS` entries are copied on every return so renderers can animate a spot without changing the constants.

## Error handling

The function is total over its input type. There are no thrown errors. `takenAt` in the future gives a negative age and holds "taken"; the caller supplies a sane `now`.

## Testing

`tests/stage.test.ts` (node:test) covers every rule, the priority order (knock over reminder, messages over reminder, missed over taken hold, quiet ignored when awake), the TAKEN_HOLD_MS boundary at 5999 and 6000 ms, spot copies, and every `lcdText` mode.

## Privacy

The module reads and stores no audio, transcript or conversation text. It adds no event kind.
