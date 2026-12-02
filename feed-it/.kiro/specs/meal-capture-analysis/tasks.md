# Tasks: Meal capture and analysis

- [ ] 1. Project scaffold and shared types
  - [ ] 1.1 Vite + React 18 + TS strict, vitest, `motion`, `idb-keyval`; scripts `dev`, `build`, `test`, `typecheck`
  - [ ] 1.2 `src/lib/types.ts` with `FoodGroup`, `FoodItem` (incl. `fibre`, `group`, `confidence`, `remembered`, `modelName`), `AnalyzeResponse`, `Photo`, `Meal`, `Settings`, `DayKey`
  - [ ] 1.5 Add `fast-check` as a dev dependency for property tests
  - [ ] 1.3 `src/styles/tokens.css` and base `app.css` per `design.md` steering
  - [ ] 1.4 `src/copy.ts` skeleton with namespaces `capture`, `review`, `today`, `history`, `settings`, `errors`
  - _Requirements: 4.2, 5.1_

- [ ] 2. Day and image helpers
  - [ ] 2.1 `src/lib/day.ts`: `dayKey(ms)`, `isSameDay`, `recentDayKeys(n, now)`; tests across midnight and DST
  - [ ] 2.2 `src/lib/image.ts`: `fitWithin(w, h, max)`, `normalize(file) -> {blob, width, height}` (cap 2048), `downscaleForUpload(blob) -> dataURL` (768, q 0.8)
  - [ ] 2.3 `image.test.ts` for `fitWithin`
  - _Requirements: 1.2, 2.1, 6.4_

- [ ] 3. Storage layer `src/lib/db.ts`
  - [ ] 3.1 idb-keyval stores for photos, meals, settings; separate demo store selected by `setDbMode("real" | "demo")`
  - [ ] 3.2 `putPhoto`, `getPhoto`, `updatePhoto`, `listPhotosByDay`
  - [ ] 3.3 `putMeal`, `getMeal`, `deleteMeal` (clears `Photo.mealId`), `listMealsByDay`, `listDayTotals`
  - [ ] 3.4 `getSettings` with defaults (1800-2400, hideNumbers false), `putSettings` with min/max validation
  - [ ] 3.5 Quota error surfaced as a typed error
  - _Requirements: 1.2, 5.1, 5.3, 5.4, 6.3_

- [ ] 4. Server function `api/analyze.ts`
  - [ ] 4.1 POST-only handler, body parse, 1.5 MB and data-URL type check → 400 `bad-image`
  - [ ] 4.2 In-memory sliding-window rate limit, 8/60 s per first `x-forwarded-for` hop
  - [ ] 4.3 Per-instance daily cap from `ANALYZE_DAILY_CAP` (default 300), UTC reset
  - [ ] 4.4 Foundry chat completions call with image part, JSON response format, 20 s abort
  - [ ] 4.5 `validateItems()` clamp and coerce (kcal, macros, fibre); group enum with `other` fallback; item confidence clamp/default; bbox clamp and null tiny boxes; max 12 items
  - [ ] 4.6 Deterministic `fallback(reason)`; every failure path returns 200 + fallback (except bad-image)
  - [ ] 4.7 Single-line structured log `{status, source, reason, ms, n}`; no key, no image, no body
  - [ ] 4.8 `api/analyze.test.ts` covering rate, cap, no-key, model-error, clamping, group/confidence defaults, and log redaction; fast-check property for P5
  - [ ] 4.9 System prompt asks for `group`, `fibre`, and per-item `confidence` alongside existing fields
  - _Requirements: 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [ ] 5. Client analysis `src/lib/analyze.ts`
  - [ ] 5.1 `analyzePhoto(blob, {signal})` with 25 s timeout and local fallback (`offline`, `timeout`)
  - [ ] 5.2 Compute and return `modelKcal` alongside the response
  - [ ] 5.3 Hand items to `applyCorrections` before Review renders them (see `corrections-memory` tasks)
  - _Requirements: 2.1, 2.5, 2.6, 2.8_

- [ ] 6. Capture screen
  - [ ] 6.1 Big capture button (file input, `accept="image/*" capture="environment"`) and "choose from library"
  - [ ] 6.2 Normalize, store Photo with `mealId: null`, navigate to Review
  - [ ] 6.3 Bad-file error state
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [ ] 7. Review screen and ItemEditor
  - [ ] 7.1 Photo with bbox overlays and text labels; loading state with cancel
  - [ ] 7.2 `ItemEditor`: name, portion, kcal, macros, fibre, group picker, remove; "add item"; 44 px targets
  - [ ] 7.3 Live total; low-confidence note; fallback note with first-item focus
  - [ ] 7.4 Hide-numbers variant with qualitative size and per-item reveal
  - [ ] 7.5 Manual meal (no photo) path
  - [ ] 7.6 "Feed it": save Meal with `modelItems`/`modelKcal`, link Photo, navigate to Today with `justLogged`
  - [ ] 7.7 Per-item confidence label and meter (sure / fairly sure / guessing); highlight guessing items
  - _Requirements: 1.5, 2.4, 2.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 5.1, 5.2_

- [ ] 8. Today and History
  - [ ] 8.1 Fuel range soft band with neutral accent marker; no remaining/over copy, no red
  - [ ] 8.2 Today's meals list; tap to reopen in Review for edit or delete
  - [ ] 8.3 History list of past days newest first with totals or fullness and thumbnails
  - [ ] 8.4 Settings: fuel range inputs with validation
  - _Requirements: 5.3, 5.4, 6.1, 6.2, 6.3, 6.5_

- [ ] 9. Deploy
  - [ ] 9.1 Vercel project `kiroween-feed-it`; set `AZURE_FOUNDRY_ENDPOINT`, `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_DEPLOYMENT` in env (never in repo)
  - [ ] 9.2 Verify built JS contains no key or endpoint string
  - [ ] 9.3 Playwright walk at 390 px: upload, review, edit, log, total updates
  - _Requirements: 3.1, 5.2, 6.1_
