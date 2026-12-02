# Tasks: Corrections memory

- [ ] 1. Pure corrections logic
  - [ ] 1.1 `src/lib/corrections.ts`: `Correction`, `HONEST_BAND`, `normalizeName`
  - [ ] 1.2 `diffCorrections(modelItems, logged, now)` pairing by item `id`; skip manual, fallback, removed, unchanged, empty keys
  - [ ] 1.3 `applyCorrections(items, store)` with name/portion always, kcal + scaled macros only within the honest band, `kcalSkipped` list
  - _Requirements: 1.1, 1.2, 1.5, 2.1, 2.2, 2.3, 2.7_

- [ ] 2. Tests `src/lib/corrections.test.ts`
  - [ ] 2.1 Example tests for normalize, diff, and apply boundaries (60% applied, 59% skipped)
  - [ ] 2.2 fast-check properties R1 (honesty preserved), R2 (idempotent), R4 (round trip)
  - _Requirements: 1.1, 1.2, 2.2, 2.3_

- [ ] 3. Persistence
  - [ ] 3.1 `db.ts`: corrections store (real and demo), `getCorrections`, `putCorrections`, `deleteCorrection`, `clearCorrections`; bump `timesApplied` on apply
  - [ ] 3.2 Include corrections in "clear data"
  - _Requirements: 1.3, 1.4, 3.3, 3.4_

- [ ] 4. Review integration
  - [ ] 4.1 Set `modelName` on every model item in `analyze.ts`; run `applyCorrections` before Review state
  - [ ] 4.2 "Remembered" badge on `ItemEditor` with accessible label; "Morsel saw more this time" hint for kcal-skipped items
  - [ ] 4.3 Badge menu: "Use the model's guess this time" and "Forget this fix"
  - [ ] 4.4 On "Feed it", store `diffCorrections(modelItems, items)`
  - [ ] 4.5 Confirm raw `modelKcal`/`modelItems` are saved unchanged (test with a corrected item)
  - _Requirements: 1.1, 2.1, 2.3, 2.4, 2.5, 2.6_

- [ ] 5. Settings
  - [ ] 5.1 "What Morsel remembers" list, newest first, kcal hidden when numbers are hidden
  - [ ] 5.2 Forget one / forget all
  - _Requirements: 3.1, 3.2_

- [ ] 6. Copy
  - [ ] 6.1 Add `corrections.*` strings (badge, hint, menu, settings list) to `copy.ts`; run tone lint hook
  - _Requirements: 2.3, 2.4, 2.5, 3.1_
