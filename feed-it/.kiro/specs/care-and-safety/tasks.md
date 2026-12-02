# Tasks: Care and safety

- [ ] 1. Care logic
  - [ ] 1.1 `src/lib/care.ts`: constants, `CARE_LINKS` (Beat, NEDA, Find A Helpline), `CareInput`, `CareResult`, `shouldShowCareNote`
  - [ ] 1.2 `src/lib/care.test.ts`: show/hide cases, < 3 logged days, gaps, today excluded, 999/1000 boundary, snooze 6 vs 8 days, `CARE_LINKS` shape; fast-check C1, C3, C4
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.9_

- [ ] 2. Number formatting and fullness
  - [ ] 2.1 `src/lib/format.ts`: `formatKcal`, `formatGrams` returning null when `hideNumbers`; `fullnessFor(total, min, max)`
  - [ ] 2.2 `src/lib/format.test.ts`: null when hidden, fullness boundaries
  - [ ] 2.3 Replace any direct number rendering in screens/components with the formatter
  - _Requirements: 3.2, 3.3, 3.6_

- [ ] 3. CareNote component
  - [ ] 3.1 `CareNote.tsx`: calm Morsel with lantern, copy from `copy.care`, the three `CARE_LINKS` with region labels (new tab, `rel="noopener"`), "Not now" button
  - [ ] 3.2 Dismiss writes `careDismissedAt` via `db.putSettings`
  - [ ] 3.3 Render on Today when `shouldShowCareNote(...).show`; force Morsel state to `idle`/`content` unless an honesty offense is active
  - [ ] 3.4 Settings "Support" section listing `CARE_LINKS` at all times
  - _Requirements: 1.2, 1.5, 1.6, 1.7, 1.8, 1.10_

- [ ] 4. Fuel range presentation
  - [ ] 4.1 Single-accent marker for all positions; no warning icon; no remaining/over copy
  - [ ] 4.2 Tick labels via `formatKcal`; band without labels when hidden
  - _Requirements: 2.1, 2.2, 2.3, 3.5_

- [ ] 5. Hide numbers setting
  - [ ] 5.1 Toggle in Settings with explanation, persisted in `Settings.hideNumbers`
  - [ ] 5.2 Today shows fullness label; History shows fullness per day; Review shows qualitative sizes
  - [ ] 5.3 Morsel aria labels and speech contain no numbers when hidden
  - [ ] 5.4 Default to hidden while settings are loading
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [ ] 6. Copy safeguards
  - [ ] 6.1 `src/copy.test.ts`: flatten `copy.ts`, assert no banned terms; care strings contain no digits
  - [ ] 6.2 Write shaved-meal copy that offers the first guess back without accusation
  - [ ] 6.3 Confirm no confirm-dialog or reason prompt on editing down
  - _Requirements: 2.4, 2.5, 2.7, 4.1, 4.2, 4.3_

- [ ] 7. Audit
  - [ ] 7.1 Grep the codebase for red hex values, `remaining`, `over`, `limit` in UI code
  - [ ] 7.2 Confirm no weight/body fields in types or Settings
  - [ ] 7.3 Playwright: hide numbers on → no `kcal` or gram values on Today, Review, History
  - [ ] 7.4 Before release: open each care link in a browser and confirm it is current (see `verify-production` steering)
  - _Requirements: 1.9, 2.2, 2.3, 2.6, 3.2_
