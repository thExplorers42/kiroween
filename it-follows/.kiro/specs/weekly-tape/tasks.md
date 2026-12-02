# Tasks: weekly tape

- [x] 1. Store when the tape was last watched
  - `lastTapeAt` on `AppData` in `src/lib/types.ts`
  - _Requirements: 1.2, 1.3_

- [ ] 2. Tape data in `src/lib/tape.ts`
  - [ ] 2.1 `buildTape` window and 240 evenly spaced frames from `simulate` and `pointAt`
    - _Requirements: 2.1, 2.3, 6.4_
  - [ ] 2.2 Per-day lead, steps, distance, catch and stall markers
    - _Requirements: 3.1, 3.2_
  - [ ] 2.3 Closest call with one-minute refinement
    - _Requirements: 4.1_
  - [ ] 2.4 Catch count and total caught time
    - _Requirements: 4.3_
  - [ ] 2.5 Distance banked, lead change, rest days earned and spent in the window
    - _Requirements: 5.1, 5.2, 5.3_

- [ ] 3. Tests for `buildTape`
  - [ ] 3.1 Example tests against `seedDemo(now)` in `src/lib/__tests__/tape.test.ts`
    - _Requirements: 3.1, 4.1, 4.3, 5.2_
  - [ ] 3.2 Property: frames monotone in `itDist`, lead never negative
    - _Requirements: 2.1, 2.3_

- [ ] 4. Tape screen `src/components/Tape.tsx`
  - [ ] 4.1 Map replay with progressive routes, covered trail and Its marker
    - _Requirements: 2.1, 2.2, 2.3_
  - [ ] 4.2 Found-footage overlay: noise, scanlines, tape label, running timestamp, REC
    - _Requirements: 2.4, 6.1, 6.3_
  - [ ] 4.3 Play, pause and day scrubber
    - _Requirements: 2.5_
  - [ ] 4.4 Lead chart with text alternative and current-day highlight
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [ ] 4.5 Closest call and banked distance cards with personal place and time copy
    - _Requirements: 4.2, 4.3, 5.1, 5.2, 5.3_
  - [ ] 4.6 Calm mode and reduced motion variants
    - _Requirements: 2.6, 6.2_
  - [ ] 4.7 Quiet-week card when there are no walks
    - _Requirements: 1.4_

- [ ] 5. Entry points
  - [ ] 5.1 "Watch this week's tape" in history
    - _Requirements: 1.1_
  - [ ] 5.2 "New tape" prompt on the map screen after 7 days, set `lastTapeAt` on close
    - _Requirements: 1.2, 1.3_
