# Tasks: Meal capture and analysis

Audit rule: `[x]` means implemented and covered by an automated test (or config/data verified by reading it). There are no `api/` tests, no component tests and no browser tests.

- [x] 1. Project scaffold and shared types
  - [x] 1.1 Vite + React 18 + TS strict, vitest, `motion`, `idb-keyval`; scripts `dev`, `build`, `test`, `typecheck` (verified in `package.json`)
  - [x] 1.2 `src/lib/types.ts` with `FoodGroup`, `FoodItem`, `Analysis`, `Photo`, `Meal`, `Settings`
  - [x] 1.3 `fast-check` as a dev dependency
  - [x] 1.4 `src/styles/tokens.css` and `app.css`
  - [x] 1.5 `src/copy.ts`
  - _Requirements: 4.2, 5.1_

- [ ] 2. Day and image helpers
  - [ ] 2.1 `src/lib/day.ts`: `dayKey`, `shiftDay`, `sumItems`, `dayTotals`, labels — implemented; `sumItems` and `shiftDay` are used in tests, but there are no tests across midnight or DST
  - [ ] 2.2 `src/lib/image.ts`: `downscale`, `blobToDataURL`, `cachedObjectURL` — implemented; no tests
  - _Requirements: 1.2, 2.1, 6.4_

- [ ] 3. Storage layer `src/lib/db.ts`
  - [ ] 3.1 Single idb-keyval store with `photos`, `meals`, `settings`, `corrections` and `blob:<id>` — implemented, no test
  - [ ] 3.2 `loadAll` merges settings over defaults and survives a failed read; `save` refuses to write after a failed read — implemented, no test
  - [ ] 3.3 `deleteMeal` clears `mealId` and releases the photo (in `store.tsx`) — implemented, no test
  - [ ] 3.4 Daily target input clamped to 1200-5000 in Settings — implemented, no test
  - _Requirements: 1.2, 5.1, 5.4, 6.3_

- [ ] 4. Server function `api/analyze.ts`
  - [ ] 4.1 POST-only handler, same-origin check, image check (405 / 403 / 400) — implemented, no test
  - [ ] 4.2 Rate limits: 8 per minute and 60 per day per IP, per-instance cap 400, UTC reset — implemented, no test
  - [ ] 4.3 Foundry chat completions call with image part, JSON response format, 25 s abort — implemented, no test
  - [ ] 4.4 `normalize()` clamps and coerces (at most 8 items, kcal 4000, group enum, confidence default 0.5, bbox clamp) — implemented, no test
  - [ ] 4.5 `offline(reason)` placeholders with HTTP 200 on every guard and model failure — implemented, no test
  - [ ] 4.6 Logging limited to the failure class — implemented, no test
  - [ ] 4.7 `api/analyze.test.ts` for rate limit, cap, no-key, model-error, clamping, redaction — not written
  - _Requirements: 2.2, 2.3, 2.5, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_

- [ ] 5. Client analysis `src/lib/analyze.ts`
  - [ ] 5.1 `analyzePhoto(blob, signal)` with local placeholders on failure — implemented, no test; there is no client timeout
  - [ ] 5.2 Review sets `seenKcal`, runs `applyCorrections`, stores the analysis on the photo — implemented, no test
  - _Requirements: 2.1, 2.6, 2.8, 3.10_

- [ ] 6. Capture
  - [ ] 6.1 `FeedSheet`: "Take a photo" (`capture="environment"`), "Choose from library", sample plates — implemented, no test
  - [ ] 6.2 `addPhotoFromFile` stores the JPEG Blob and the Photo with no `mealId`, then opens Review — implemented, no test
  - [ ] 6.3 Bad-file error state (`copy.errors.photoRead`) — implemented, no test
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [ ] 7. Review screen and ItemEditor
  - [ ] 7.1 Photo, sniffing Morsel and rotating lines while analysing; abort on close — implemented, no test
  - [ ] 7.2 `ItemEditor`: name, kcal, ×0.5 / As seen / ×1.5 / ×2 chips, portion, group, macros, fibre, remove; "Add an item" — implemented; `scaleItem` is tested in `honesty-estimate.test.ts`, the component is not
  - [ ] 7.3 Live total, note, source label — implemented, no test
  - [ ] 7.4 Hide-numbers variant (portion word, no macros) — implemented, no test; model portion text still shows grams
  - [ ] 7.5 Manual meal with no photo — not reachable
  - [ ] 7.6 "Feed Morsel" saves the Meal with `estimateKcal`, links the Photo, returns to Today with the feeding event — implemented, no test
  - [ ] 7.7 Per-item confidence word and bar — implemented, no test
  - [ ] 7.8 Under-log hint with "Use Morsel's estimate" — logic tested in `honesty-estimate.test.ts`; the UI is not
  - _Requirements: 1.5, 2.4, 2.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 5.1, 5.2, 5.5_

- [ ] 8. Today and History
  - [ ] 8.1 Daily fuel bar, single color, capped at 100%; no remaining/over copy — implemented, no test
  - [ ] 8.2 Today's meals list; tap to reopen in Review for "Save changes" or "Remove from log" — implemented, no test
  - [ ] 8.3 History: 7-day strip and past days newest first with totals or fullness words and thumbnails — implemented, no test
  - [ ] 8.4 Settings: daily target input with 1200-5000 clamp — implemented, no test
  - _Requirements: 5.3, 5.4, 6.1, 6.2, 6.3, 6.5_

- [ ] 9. Deploy
  - [ ] 9.1 Vercel project `kiroween-feed-it` with `AZURE_FOUNDRY_OPENAI_V1`, `AZURE_FOUNDRY_KEY` in env — not verified from the repo
  - [ ] 9.2 Verify the built JS contains no key or endpoint string — not run
  - [ ] 9.3 Browser walk at 390 px (`verify-production`) — not run
  - _Requirements: 3.1, 5.2, 6.1_
