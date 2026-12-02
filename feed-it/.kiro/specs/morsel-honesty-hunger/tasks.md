# Tasks: Morsel and the honesty hunger

Audit rule: `[x]` means implemented in the code and covered by an automated test (or, for pure data, verified by reading the code). The repo has no component or browser test setup, so UI tasks stay unchecked with a note.

- [x] 1. Pure hunger logic
  - [x] 1.1 `Offence`, `HungerState`, `Mood` in `types.ts`; `GRACE_MS`, `UNDERLOG_RATIO`, `WINDOW_MS` in `hunger.ts`
  - [x] 1.2 `findOffences`, `computeHunger` and `moodFor` per the design algorithm
  - [x] 1.3 `seenEstimate`, `looksUnderlogged`, and `mealKcal` / `sumItems` in `day.ts`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 3.1, 3.2, 3.3_

- [ ] 2. Hunger tests
  - [x] 2.1 Grace boundary (44 / 46 min) in `hunger.test.ts`
  - [x] 2.2 Level formula (+1 after 3 h, cap 3) and the 36 h window edge
  - [ ] 2.3 Bite stage values by rank and age (1 h threshold) — only "stages stay in 1..3" is tested, not the exact formula
  - [x] 2.4 60% boundary: exactly 60% is honest, just under is not
  - [x] 2.5 Low-intake independence: zero-kcal day, tiny honest meals, no photos → level 0
  - [x] 2.6 Healing: logging the photo / restoring the estimate → level 0, bites empty
  - [x] 2.7 Peckish and sleepy cosmetic; level and bites ignore time since last meal
  - [x] 2.8 fast-check properties H1, H3, H5, H6
  - [x] 2.9 `honesty-estimate.test.ts`: chips and removed items are honest, typed kcal under 60% is not, items without `seenKcal` never trigger
  - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 3.1, 3.2, 3.3, 4.1, 4.2, 4.7_

- [ ] 3. Balance logic
  - [x] 3.1 `src/lib/balance.ts`: `GOALS`, `computeBalance`, `vegPortions`, `nextCraving`
  - [x] 3.2 `src/lib/balance.test.ts`: empty day, goals, treats-only, malformed numbers, fats; fast-check B1, B2, B3
  - [ ] 3.3 Test B4 channel separation — no such test exists
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 4. Morsel component
  - [x] 4.1 Inline SVG creature with the six moods, chewing and open-mouth props (`Morsel.tsx`) — implemented, no automated test
  - [ ] 4.2 Reduced-motion variants for Morsel's own animations — not verified; only EatAnimation takes a `reduced` prop
  - [ ] 4.3 `aria-label` listing traits in words, and a mouth ref — the label is `label ?? "Morsel, <mood>"`, no traits, no ref
  - [ ] 4.4 Trait layers and bite-by-bite growth during eating (`Today` feeds `shownItems`) — implemented, no automated test
  - _Requirements: 3.7, 5.8, 5.9, 5.10, 5.11_

- [ ] 5. Eat animation
  - [ ] 5.1 `FoodCrop.tsx` circular bbox crop with a default crop — implemented, no test
  - [ ] 5.2 `EatAnimation.tsx`: plate, arcs, labels, up to 8 items, reduced-motion path — implemented, no test
  - [ ] 5.3 Live region "Morsel ate N items" — not implemented (the layer is `aria-hidden`)
  - [ ] 5.4 Today plays it after Review logs a meal (`App.tsx` sets the feeding event) — implemented, no test
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

- [ ] 6. Larder and bites
  - [ ] 6.1 `BittenThumb.tsx` with SVG mask for stages 1-3, crumbs and "Eaten" label at 3 — implemented, no test
  - [ ] 6.2 `Larder.tsx` listing all photos by day with stages and the "Unfed" tag — implemented, no test
  - [ ] 6.3 Offence rows on Today with "Log it" / "Check portions" opening Review — implemented, no test
  - [ ] 6.4 Accessible label with log status and stage — implemented, no test
  - _Requirements: 3.4, 3.5, 3.6, 3.8, 4.1, 4.2_

- [ ] 7. Healing feedback and recompute loop
  - [ ] 7.1 `now` ticks every 30 s, on visibility change and after writes; hunger derived with `useMemo` — implemented, no test
  - [ ] 7.2 Spit animation and toast when the level drops (`App.tsx`, `.hero.spitting`) — implemented, no test
  - [ ] 7.3 "I didn't eat this" (`releasePhoto`) and "Remove from log" (`deleteMeal`) — implemented, no test
  - _Requirements: 4.3, 4.4, 4.5, 4.6, 4.7_

- [ ] 8. Copy
  - [ ] 8.1 Mood lines, offence lines, `healed`, `underlogHint` in `copy.ts` — present; only the name-only hint has a string test, and there is no `copy.test.ts`
  - _Requirements: 3.6, 3.7, 4.5_
