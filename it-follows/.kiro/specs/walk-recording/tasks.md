# Tasks: walk recording

- [x] 1. Step detector
  - `StepDetector` and `requestMotion` in `src/lib/steps.ts`
  - _Requirements: 1.1, 3.1, 3.4_

- [x] 2. Recorder hook
  - [x] 2.1 `useRecorder` start, stop, cancel and cleanup in `src/hooks/useRecorder.ts`
    - _Requirements: 1.1, 1.5, 1.6, 1.7_
  - [x] 2.2 Wake lock while recording
    - _Requirements: 1.3_
  - [x] 2.3 Accuracy, jitter and speed filters
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
  - [x] 2.4 Permission and no-fix error messages
    - _Requirements: 2.5, 2.6, 2.7_
  - [x] 2.5 Sensor trust rule with stride estimate fallback
    - _Requirements: 3.2, 3.3, 3.4_
  - [ ] 2.6 Re-request the wake lock on `visibilitychange` when the page becomes visible again
    - _Requirements: 1.3_

- [x] 3. Recording screen
  - `src/components/Recording.tsx`: live distance, steps, time, accuracy
  - _Requirements: 1.4_

- [ ] 4. Save flow in the App
  - [ ] 4.1 Append the walk, call `shakeOffFor`, append any stall, save
    - _Requirements: 1.5, 7.1_
  - [ ] 4.2 Tell the user when It lost the trail, and when a walk was too short to save
    - _Requirements: 1.6, 7.2_

- [ ] 5. Manual steps
  - [x] 5.1 Form in `src/components/Walks.tsx` ("by hand" entries shown with their own thumbnail)
    - _Requirements: 4.1, 4.2_
  - [ ] 5.2 Validation: positive whole number below 100,000, with a short message
    - _Requirements: 4.3_

- [x] 6. Stats
  - `lastDays`, `streak`, `stepsFromDistance`, `walkTitle`, formatters in `src/lib/stats.ts`
  - _Requirements: 5.1, 5.3_

- [x] 7. History screen
  - `src/components/Walks.tsx`: week bar chart with goal line, streak, walk list with route thumbnails
  - _Requirements: 5.2, 5.3, 5.4_

- [ ] 8. Banked rest days
  - [x] 8.1 `restBank`, `BANK_MULTIPLE`, `BANK_MAX`, `REST_DAY_MS` in `src/lib/stats.ts`
    - _Requirements: 6.1, 6.2, 6.3_
  - [ ] 8.2 Spend action that adds a `'rest-day'` stall, disabled at zero balance, kind copy
    - _Requirements: 6.4, 6.5, 6.6_
  - [ ] 8.3 Unit tests for `restBank` (cap, spent, days below the multiple)
    - _Requirements: 6.1, 6.2, 6.3_

- [x] 9. Settings screen
  - `src/components/SettingsView.tsx`: goal steps, stride, Its pace, calm, sound, glimpses, demo or real data
  - _Requirements: 5.5_

- [ ] 10. Export, import and delete
  - [x] 10.1 Export current mode to a JSON download (`SettingsView.tsx`)
    - _Requirements: 8.1_
  - [ ] 10.2 Import exists with a basic check (`version === 1`, walks is an array); move full validation to a pure `validateImport` in `src/lib/store.ts` with tests, import into the current mode only
    - _Requirements: 8.2, 8.3, 8.5_
  - [x] 10.3 Delete data with a confirm step (`SettingsView.tsx`, `onWipe`)
    - _Requirements: 8.4_

- [x] 11. Storage per mode
  - `load`, `save`, `wipe`, `loadMode`, `saveMode` with separate keys and in-memory fallback in `src/lib/store.ts`
  - _Requirements: 8.5, 8.6_

- [ ] 12. Tests for the recorder pieces
  - `StepDetector` synthetic signals, extracted `acceptFix`, `streak` edge cases
  - _Requirements: 2.1, 2.2, 2.3, 3.1, 5.3_
