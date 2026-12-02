# Tasks: Corrections memory

Audit rule: `[x]` means implemented and covered by an automated test (or pure data verified by reading the code). No component or browser tests exist.

- [x] 1. Pure corrections logic
  - [x] 1.1 `src/lib/corrections.ts`: `Correction` (in `types.ts`), `normName`
  - [x] 1.2 `isMeaningfulEdit` and `toCorrection` (kcal change over 10%, name or portion change)
  - [x] 1.3 `applyCorrections` with the honest band and the `'name-only'` branch
  - _Requirements: 1.1, 1.3, 1.5, 2.1, 2.2, 2.3, 2.5, 2.6_

- [x] 2. Tests `src/lib/corrections.test.ts` and `logic.test.ts`
  - [x] 2.1 Examples for normalize, apply, and the 60% boundary (full at `ceil(0.6 m)`, name-only one below)
  - [x] 2.2 fast-check R1, R2, R4, P6 (bbox, id, `seenAs` survive; no mutation)
  - [x] 2.3 Hunger link: an applied below-band memory raises no under-logged offence; a hand edit to 30% still does
  - _Requirements: 1.1, 1.5, 2.2, 2.3, 2.5, 2.6_

- [ ] 3. Persistence
  - [x] 3.1 `corrections` key in `db.ts` (`Snapshot`), loaded in `loadAll`, saved by `commit('corrections', ...)`
  - [x] 3.2 "Erase everything" (`wipe`) clears corrections
  - [ ] 3.3 Test that `logMeal` stores a correction — `logMeal` is in `store.tsx` (React) and has no test
  - _Requirements: 1.3, 1.4, 3.2_

- [ ] 4. Review integration
  - [ ] 4.1 `seenAs` set in `analyzePhoto`; `applyCorrections` run in Review before showing items — implemented, no test
  - [ ] 4.2 "Remembered" / "Name remembered" chip with hint and accessible label on `ItemEditor` — implemented, no test
  - [ ] 4.3 Badge menu to revert one item or forget the fix — not implemented
  - [ ] 4.4 On "Feed Morsel", store corrections for meaningful edits (in `logMeal`) — implemented, no test
  - [ ] 4.5 `seenKcal` stays the model's kcal through corrections — implemented (Review sets it first); property R3 covers `corrections.ts` only
  - _Requirements: 1.1, 2.1, 2.4, 2.5, 3.4_

- [ ] 5. Settings
  - [ ] 5.1 "Remembered corrections" list, newest first, kcal hidden when numbers are hidden — implemented, no test
  - [ ] 5.2 Forget one / forget all — not implemented (only "Erase everything")
  - _Requirements: 3.1, 3.3_

- [x] 6. Copy
  - [x] 6.1 `remembered`, `rememberedHint`, `rememberedNameOnly`, `rememberedNameOnlyHint` in `copy.ts`; the name-only hint is checked for digits, units and banned words in `logic.test.ts`
  - _Requirements: 2.4_
