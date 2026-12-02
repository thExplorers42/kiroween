# Implementation Plan

## Overview

The pure stage logic comes first, with tests. Tasks 1 to 3 were done by Kiro (run 10). Tasks 4 and 5, the React component (`components/stage/KitchenScene.tsx`) and its wiring into `/home/[code]` (`components/machine/Device.tsx`), were done afterwards by a Claude Code agent against `stageView()`.

## Tasks

- [x] 1. Write the spec (requirements, design, tasks)
  - _Requirements: 5.3_

- [x] 2. Implement `lib/stage.ts`
  - [x] 2.1 Export the types, `TAKEN_HOLD_MS` and `SPOTS`, with no imports
    - _Requirements: 5.1, 5.3_
  - [x] 2.2 Implement the asleep and waking rules
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1_
  - [x] 2.3 Implement the awake plate, dim and lamp rules and the priority order
    - _Requirements: 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_
  - [x] 2.4 Return a copy of the spot every time
    - _Requirements: 5.2_
  - [x] 2.5 Implement `lcdText`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 3. Write `tests/stage.test.ts` and make `npm test` pass
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 4. Build the Stage component that renders a `StageView` (plates, Hob sprite, darkness layer, LCD)
  - _Requirements: 7.1, 7.2_

- [x] 5. Derive `StageInput` from the household status in `/home/[code]`
  - _Requirements: 7.1, 7.2_
