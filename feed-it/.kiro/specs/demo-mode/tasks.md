# Tasks: Demo mode

Audit rule: `[x]` means implemented and covered by an automated test (or pure data verified by reading the code). There are no tests for `samples.ts`, `buildDemo` or the sample flow, and no browser tests.

- [ ] 1. Sample assets
  - [x] 1.1 Six photos in `public/samples/` (900 px square JPEG) — verified present
  - [x] 1.2 Saved analyses in `src/data/sample-analyses.json` via `scripts/cache-samples.mts`; every bbox is inside the unit square (checked by script during this audit, not by a test)
  - [x] 1.3 `src/data/samples.ts`: `TITLES`, `SAMPLES`, `sampleAnalysis`
  - [ ] 1.4 `src/data/samples.test.ts`: bbox bounds, kcal sums, valid groups, files exist, core groups covered — no such test (the data does cover veg, fruit, protein, grain and dairy)
  - _Requirements: 2.1, 2.2, 2.3_

- [ ] 2. Sample day
  - [x] 2.1 `buildDemo(now)` with three honest past days, two recent logged plates and one unlogged plate
  - [ ] 2.2 Test `buildDemo`: the unlogged plate gives level 2, the care note stays off — no test
  - [ ] 2.3 `loadDemo()` replaces only sample photos and their meals, sets `onboarded` (in `store.tsx`) — implemented, no test
  - _Requirements: 1.2, 1.4, 3.1, 3.2, 3.4_

- [ ] 3. Entry points
  - [ ] 3.1 Onboarding "Show me with a sample day" and "Skip to a sample day" — implemented, no test
  - [ ] 3.2 Settings "Load a sample day" — implemented, no test
  - [ ] 3.3 "Erase everything" (`wipe`) — implemented, no test
  - _Requirements: 1.1, 1.2, 1.3, 3.6_

- [ ] 4. Sample flow
  - [ ] 4.1 `FeedSheet` lists samples and calls `addSamplePhoto(src, sampleAnalysis(key))` — implemented, no test
  - [ ] 4.2 Review uses a photo's saved analysis without fetching — implemented, no test
  - [ ] 4.3 Real captures still use `/api/analyze`, with placeholder fallback (`analyzePhoto`) — implemented, no test
  - _Requirements: 2.4, 2.5, 2.6, 2.7, 4.1, 4.3_

- [ ] 5. Honesty showcase
  - [ ] 5.1 The unlogged sample plate makes Morsel hungry and heals on logging — logic tested with generic photos in `hunger.test.ts`, not with `buildDemo`
  - _Requirements: 3.3, 3.5_

- [ ] 6. Verification
  - [ ] 6.1 Browser walk of the sample flow on production (`verify-production`) — not run in this audit
  - _Requirements: 2.6, 3.3, 4.1, 4.2_
