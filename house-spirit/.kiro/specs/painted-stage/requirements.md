# Requirements Document

## Introduction

The kitchen device at `/home/<code>` becomes a painted 1600x900 stage. It shows a painted kitchen plate (night, day, or missed with a dim lamp and a red light), the spirit Hob as a cut-out sprite with a code-drawn face in one of three poses, a darkness layer with a radial spotlight on the active subject, and an LCD on the answering machine.

The React component only renders. Every decision about plate, pose, spotlight and LCD mode comes from one pure function, `stageView`, in `lib/stage.ts`, so the decisions can be tested. Its input comes from the real household status (dose slots, a quiet alert, a pending knock, unplayed messages), never from timers. No audio, transcript or conversation text is stored or read by this feature.

## Glossary

- **Stage_Engine**: the pure module `lib/stage.ts`. It has no imports, no React and no clock.
- **Stage_Input**: the plain object passed to `stageView`.
- **Stage_View**: the object returned by `stageView`: scene, plate, pose, spot, dim, lcd, lampOn.
- **Asleep**: `awake` is false and `waking` is false.
- **Spot**: a circle `{x, y, r}` in stage pixels on the 1600x900 stage.
- **TAKEN_HOLD_MS**: 6000 ms, how long the "taken" scene is held after a confirmed dose.

## Requirements

### Requirement 1: Asleep house

**User Story:** As an elder, I want the machine to look dark and quiet until I wake it, so that it feels like an ordinary appliance at night.

#### Acceptance Criteria

1. WHILE the house is Asleep and a dose is missed, THE Stage_Engine SHALL return scene "missed", plate "missed", lcd "due", pose "hidden", spot machine, lampOn false and dim 0.84.
2. WHILE the house is Asleep and no dose is missed and the household is quiet, THE Stage_Engine SHALL return scene "quiet", plate "missed", lcd "clock", pose "hidden", spot machine, lampOn false and dim 0.84.
3. WHILE the house is Asleep and no dose is missed and the household is not quiet, THE Stage_Engine SHALL return scene "night", plate "night", pose "hidden", spot machine, lampOn false and dim 0.78.
4. WHILE the scene is "night" and a dose is due, THE Stage_Engine SHALL return lcd "due"; otherwise it SHALL return lcd "clock".

### Requirement 2: Waking

**User Story:** As an elder, I want the lamp to come up and the spirit to wave when I wake it.

#### Acceptance Criteria

1. WHILE `waking` is true, THE Stage_Engine SHALL return scene "waking", plate "day", pose "wave", spot hob, lcd "clock", lampOn true and dim 0.3, whatever the other inputs are.

### Requirement 3: Awake plate and dimming

**User Story:** As a family member, I want a missed dose to show on the plate, but a quiet house to not dim a room where the elder is clearly present.

#### Acceptance Criteria

1. WHILE the house is awake and not waking and a dose is missed, THE Stage_Engine SHALL use plate "missed", dim 0.62 and lampOn false, except that a missed dose never produces the "taken" scene (see 4.4).
2. WHILE the house is awake and not waking and no dose is missed, THE Stage_Engine SHALL use plate "day", dim 0.3 and lampOn true.
3. WHILE the house is awake, THE Stage_Engine SHALL ignore the `quiet` input.

### Requirement 4: Awake scene priority

**User Story:** As an elder, I want the machine to show the most important thing first.

#### Acceptance Criteria

1. WHILE the house is awake and not waking and `greeting` is true, THE Stage_Engine SHALL return scene "greeting", pose "wave", spot hob and lcd "clock".
2. WHEN `greeting` is false and `knocking` is true, THE Stage_Engine SHALL return scene "knock", pose "wave", spot hob and lcd "knock".
3. WHEN neither greeting nor knocking applies and `playingMessages` is true, THE Stage_Engine SHALL return scene "messages", pose "idle", spot light and lcd "msg".
4. WHEN none of the above applies and `takenAt` is not null and `now - takenAt` is less than TAKEN_HOLD_MS and no dose is due and no dose is missed, THE Stage_Engine SHALL return scene "taken", plate "day", pose "wave", spot hob, lcd "taken" and lampOn true.
5. WHEN `now - takenAt` equals or exceeds TAKEN_HOLD_MS, THE Stage_Engine SHALL NOT return scene "taken".
6. WHEN none of the above applies and a dose is missed, THE Stage_Engine SHALL return scene "missed", pose "peek", spot reminder and lcd "due".
7. WHEN none of the above applies and a dose is due, THE Stage_Engine SHALL return scene "reminder", pose "peek", spot reminder and lcd "due".
8. WHEN none of the above applies, THE Stage_Engine SHALL return scene "idle", pose "idle", spot hob and lcd "clock".

### Requirement 5: Purity

**User Story:** As a developer, I want the stage decisions testable without a browser.

#### Acceptance Criteria

1. THE Stage_Engine SHALL have no imports, SHALL NOT read the clock, and SHALL take time only through `Stage_Input.now`.
2. THE Stage_Engine SHALL return a new Spot object on every call, never the shared `SPOTS` entry.
3. THE Stage_Engine SHALL export `Scene`, `Plate`, `Pose`, `LcdMode`, `Spot`, `StageInput`, `StageView`, `TAKEN_HOLD_MS`, `SPOTS`, `stageView` and `lcdText`.

### Requirement 6: LCD text

**User Story:** As an elder, I want the LCD to say a short word that matches what the spirit is doing.

#### Acceptance Criteria

1. WHEN the mode is "due", THE Stage_Engine SHALL return "DUE" when `Math.floor(tick / 2) % 2 === 0` and the clock string otherwise.
2. WHEN the mode is "taken", THE Stage_Engine SHALL return "TAKEN".
3. WHEN the mode is "knock", THE Stage_Engine SHALL return "KNOCK".
4. WHEN the mode is "msg", THE Stage_Engine SHALL return `MSG <n>` if `unplayed` is greater than 0, otherwise "MSG".
5. WHEN the mode is "clock", THE Stage_Engine SHALL return the clock string.

### Requirement 7: Data source

**User Story:** As a family member, I want the stage to reflect what is really happening in the house.

#### Acceptance Criteria

1. THE Stage_Input SHALL be derived from the household status (slot states, a "quiet" alert, a pending knock, unplayed messages) and from the server-confirmed dose result.
2. THE Stage component SHALL NOT start scene changes from timers other than the `now` value used for TAKEN_HOLD_MS.
