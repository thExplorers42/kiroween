# Tasks: Care and safety

Audit rule: `[x]` means implemented and covered by an automated test, or pure data verified by reading the code. The repo has no component or browser tests, so UI tasks stay unchecked with a note.

- [x] 1. Care logic
  - [x] 1.1 `src/lib/care.ts`: constants, `CARE_LINKS`, `lowIntakeDays`, `shouldShowCare`
  - [x] 1.2 `src/lib/care.test.ts`: show/hide cases (rule now defined in `care-net-gaps`: empty days count from the earliest logged day in the last 7), gaps, today excluded, 999/1000, dismissal, `CARE_LINKS` shape; fast-check C1-C4
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.9_

- [ ] 2. Fullness words and number hiding
  - [x] 2.1 `fullnessWord` and `portionWord` in `care.ts`; fullness words tested in `logic.test.ts`
  - [ ] 2.2 One formatter that returns null when hidden — not built; screens branch on `hideNumbers` inline
  - [ ] 2.3 Boundary tests for `fullnessWord` / `portionWord` — only a "never ranks small as achievement" test exists
  - [ ] 2.4 Hide grams inside model portion text — not done; portion text renders as is
  - _Requirements: 3.2, 3.3, 3.4, 3.6, 3.7_

- [ ] 3. CareNote component
  - [ ] 3.1 `CareNote.tsx` with `copy.care`, three links, hide-numbers button, dismiss — implemented, no test
  - [ ] 3.2 Dismiss writes `careDismissedUntil = today + 6` through `updateSettings` — implemented, only the pure side tested
  - [ ] 3.3 Rendered on Today when `shouldShowCare` is true — implemented, no test
  - [ ] 3.4 Settings preview of the note — implemented, no test; links are not listed outside the preview
  - _Requirements: 1.2, 1.5, 1.6, 1.7, 1.8, 1.10, 1.11_

- [ ] 4. Daily target presentation
  - [ ] 4.1 Single-color fill capped at 100%, no warning icon, no remaining/over copy — implemented, no test
  - [ ] 4.2 Fullness word instead of numbers when hidden — implemented, no test
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 5. Hide numbers setting
  - [ ] 5.1 Toggle in Settings, persisted in `Settings.hideNumbers` (`DEFAULT_SETTINGS` merged on load) — implemented, no test
  - [ ] 5.2 Today, History, Review and Settings corrections list show words instead of numbers — implemented, no test
  - _Requirements: 3.1, 3.2, 3.5_

- [ ] 6. Copy safeguards
  - [ ] 6.1 `copy-guard` and `copy-tone-lint` hooks screen copy — hooks exist; there is no `copy.test.ts` banned-term test
  - [ ] 6.2 Under-log copy offers Morsel's estimate back without accusation (`underlogHint`, `restoreEstimate`) — present, no test
  - [ ] 6.3 No confirm dialog or reason prompt when editing down — true in Review, no test
  - _Requirements: 2.4, 2.5, 2.7, 4.1, 4.2, 4.3_

- [ ] 7. Audit
  - [ ] 7.1 Grep UI code for red hex values, `remaining`, `over`, `limit` — not run as part of this audit
  - [x] 7.2 No weight or body fields in `types.ts` or `Settings` (verified by reading `types.ts`)
  - [ ] 7.3 Playwright: hide numbers on → no kcal or gram values — no browser tests
  - [ ] 7.4 Before release: open each care link in a browser (see `verify-production`) — not done in this audit
  - _Requirements: 1.9, 2.2, 2.3, 2.6, 3.2_
