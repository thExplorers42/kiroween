# Tasks: Demo mode

- [ ] 1. Sample assets
  - [ ] 1.1 Add 4+ meal photos to `public/samples/` (breakfast, multi-item lunch, snack, dinner), ≤ 768 px, ≤ 150 KB, no EXIF
  - [ ] 1.2 Run each through `api/analyze.ts` (`vercel dev`), hand-correct items and bboxes
  - [ ] 1.3 `src/data/samples.ts` with `SampleMeal[]`, `source: "sample"`
  - [ ] 1.4 `src/data/samples.test.ts`: bbox bounds, kcal > 0, valid `group`, confidence 0-1, files exist, all core groups covered across samples
  - _Requirements: 2.1, 2.2_

- [ ] 2. Demo state and clock
  - [ ] 2.1 `src/lib/demo.ts`: `DemoState`, `demoNow`, persisted offset in demo store, `reset()`
  - [ ] 2.2 `useNow()` hook used by Today and History; passes demo-adjusted `now` into `computeHunger` and `shouldShowCareNote`
  - [ ] 2.3 `demo.test.ts`
  - _Requirements: 3.2, 3.4_

- [ ] 3. Store switching
  - [ ] 3.1 `db.setDbMode("real" | "demo")` selecting store `feed-it` or `feed-it-demo`
  - [ ] 3.2 In-memory fallback store when IndexedDB is unavailable in demo mode
  - [ ] 3.3 Test: writes in demo mode do not appear in real mode
  - _Requirements: 1.5_

- [ ] 4. Entry points
  - [ ] 4.1 `?demo=1` turns demo on at boot
  - [ ] 4.2 First-run "Try with sample meals" button on Today
  - [ ] 4.3 Settings toggle; header "Demo" badge
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [ ] 5. Sample flow
  - [ ] 5.1 `SampleGrid` on Capture in demo mode, preloaded, broken samples hidden
  - [ ] 5.2 Picking a sample fetches the Blob and stores a Photo with `sampleId`
  - [ ] 5.3 `analyzePhoto` returns cached analysis after ~700 ms for `sampleId`, no fetch; test with fetch spy
  - [ ] 5.4 Real captures in demo mode still use `/api/analyze`
  - _Requirements: 2.3, 2.4, 2.5, 2.6, 4.1, 4.2, 4.3_

- [ ] 6. Honesty showcase controls
  - [ ] 6.1 "Skip ahead 1 hour" on Today (demo only), triggers recompute
  - [ ] 6.2 "Reset demo" in Settings and Today overflow
  - [ ] 6.3 Confirm no low-intake history is seeded
  - _Requirements: 3.1, 3.3, 3.4, 3.5_

- [ ] 7. Verification
  - [ ] 7.1 Playwright walk on production with `?demo=1` at 390 px: sample → feed → skip ahead → bite → heal → reset; no `/api/analyze` requests
  - _Requirements: 2.5, 3.3, 4.1_
