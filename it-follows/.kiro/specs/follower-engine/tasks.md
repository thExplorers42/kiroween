# Tasks: follower engine

- [x] 1. Define core types
  - `Pt`, `Walk`, `Stall`, `Settings`, `AppData`, `DEFAULT_SETTINGS` in `src/lib/types.ts`
  - _Requirements: 1.2, 1.4, 2.3, 6.1_

- [x] 2. Geometry helpers
  - `haversine`, `pathLength`, `bearing` in `src/lib/geo.ts`
  - _Requirements: 1.2, 7.1_

- [x] 3. Build the trail
  - [x] 3.1 `buildTrail` sorts by start, accumulates offsets, keeps manual walks as distance only
    - _Requirements: 1.1, 1.2, 1.4, 1.5_
  - [x] 3.2 Rescale cumulative distances when stored distance differs from point length by more than 1 m
    - _Requirements: 1.3_
  - [x] 3.3 `userDistanceAt` counts walks in progress point by point
    - _Requirements: 3.3_

- [x] 4. Event-driven simulation
  - [x] 4.1 `simulate` integrates between walk ends, stall bounds and `now` at constant pace
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
  - [x] 4.2 Clamp to completed distance, set `caught`, interpolated `caughtSince`, count `catches`
    - _Requirements: 3.1, 3.2, 4.1, 4.2, 4.4_
  - [x] 4.3 Resume when a new walk extends the trail by more than 0.5 m
    - _Requirements: 4.3_
  - [x] 4.4 ETA from lead and speed, plus remaining stall time; `Infinity` at zero pace
    - _Requirements: 5.1, 5.2, 5.3_

- [x] 5. Shake-off
  - `SHAKE_OFF_M`, `SHAKE_OFF_STALL_MS`, `shakeOffFor` in `src/lib/follower.ts`
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 6. Map position
  - [x] 6.1 `pointAt` with binary search and linear interpolation, clamped at walk ends
    - _Requirements: 7.1, 7.2_
  - [x] 6.2 Off-map stretches stand at the last known GPS point, falling back to the next one
    - _Requirements: 7.3, 7.4_
  - [x] 6.3 `sliceTrail` for the covered red line
    - _Requirements: 7.5_

- [x] 7. Example tests in `src/lib/__tests__/follower.test.ts`
  - Constant pace, rest-day catch, resume, 12 h shake-off, interpolation, off-map, demo seed
  - _Requirements: 2.3, 4.1, 4.3, 5.1, 6.1, 6.4, 7.1, 7.3_

- [x] 8. Property tests in `src/lib/__tests__/follower.property.test.ts`
  - [x] 8.1 Add `fast-check` as a dev dependency and write walk, stall and time generators (non-overlapping walks, mixed GPS and manual)
    - _Requirements: 1.1, 2.6_
  - [x] 8.2 P1 never passes you, P2 lead non-negative, P7 caught means at the end
    - _Requirements: 3.1, 3.2, 4.1, 4.2_
  - [x] 8.3 P3 monotone itDist, P4 never faster than pace
    - _Requirements: 2.3, 3.4_
  - [x] 8.4 P5 determinism and order independence, P8 trail length
    - _Requirements: 1.1, 1.2, 1.4, 2.5, 2.6_
  - [x] 8.5 P6 stalls freeze It
    - _Requirements: 6.4, 8.2_
  - [x] 8.6 P9 and P10 for `pointAt`
    - _Requirements: 7.1, 7.2, 7.3_

- [x] 9. Rest token stall
  - [x] 9.1 Widen `Stall.reason` to `'shook-off' | 'rest-day'`
    - _Requirements: 8.1_
  - [x] 9.2 `restStall(stalls, spentAt)` that chains after any stall covering `spentAt`, with tests
    - _Requirements: 8.1, 8.2, 8.3_

- [x] 10. Add a `test` script (`vitest run`) to `package.json`
  - _Requirements: 2.6_
