# Implementation Plan

- [x] 1. Write bug condition exploration tests
  - **Property 1: Bug Condition** - Remembered corrections cross the honesty band, malformed numbers lower traits, fats count toward variety
  - **CRITICAL**: These tests MUST FAIL on unfixed code. Failure confirms the bugs exist.
  - **DO NOT attempt to fix the tests or the code when they fail**
  - **NOTE**: These tests encode the expected behavior. They validate the fix when they pass after implementation.
  - **GOAL**: Surface counterexamples that demonstrate each of the three defects
  - **Scoped PBT Approach**: Scope each property to the bug condition (C1, C2, C3 from design). Add the concrete example from the design as a plain `it` next to each property so the counterexample is reproducible.
  - Add the tests to `src/lib/corrections.test.ts` (C1) and `src/lib/balance.test.ts` (C2, C3). Do not edit `corrections.ts`, `balance.ts`, `types.ts`, `copy.ts` or `ItemEditor.tsx` in this task.
  - C1 property: for any model item with `kcal > 0` and a matching correction with stored kcal in `[0, ceil(0.6 * kcal) - 1]`, `applyCorrections` returns `name` and `group` from the correction, the model's `portion`, the model's `grams`, `kcal`, `protein`, `carbs`, `fat`, `fibre`, `remembered === 'name-only'`, and `out.kcal * 5 >= it.kcal * 3`. Because `remembered` is currently typed `boolean`, compare through a cast so the file still typechecks, or use `toEqual` on the value.
  - C1 example: model "Garlic bread" 380 kcal, stored "Sourdough garlic toast" 220 kcal gives kcal 380 and `remembered === 'name-only'`.
  - C1 hunger link: build a meal from the applied item and a photo with `estimateKcal` 380, then assert `computeHunger` (or `findOffences`) raises no `underlogged` offence.
  - C2 property: for any list from the existing `itemsArb` plus an extra item whose `protein`, `fibre` or `grams` is drawn from `fc.oneof(fc.double({ max: -0.0001, noNaN: true }), fc.constant(NaN), fc.constant(Infinity), fc.constant(-Infinity))`, the extended `computeBalance` has finite `veg`, `protein`, `fibre`, `variety` within 0 to 1, none lower than for the original list.
  - C2 examples: `[mk({protein: 40}), mk({protein: -40})]` keeps protein equal to the first item alone. `[mk({fibre: Infinity}), mk({fibre: -Infinity})]` gives finite fibre.
  - C3 property: for any list including `fat` items, `groups` is a subset of `veg`, `fruit`, `protein`, `grain`, `dairy`, and `variety` equals the variety of the list with `fat` items removed.
  - C3 example: `[mk({group: 'grain'}), mk({group: 'fat'})]` gives `groups` equal to `['grain']` and variety 0.2.
  - Run: `npx vitest run src/lib/corrections.test.ts src/lib/balance.test.ts`
  - **EXPECTED OUTCOME**: The new tests FAIL (this is correct, it proves the bugs exist)
  - Document counterexamples found, for example "applied kcal 220 with `remembered: true` for model 380", "NaN fibre for the Infinity pair", "`'fat'` in `groups`". If a test passes unexpectedly, check `normName` key matching and whether `Infinity` is clamped before the sum.
  - Mark the task complete when the tests are written, run, and the failures are documented.
  - **Result (run before any fix):** 8 new tests failed as intended. C1: applied kcal 220 with `remembered: true` for model 380 (hunger link: 220 < 228). C2: protein 0.014284 < 0.014285 for a `-0.0001` protein item; negative protein 40/-40 gave 0; `Infinity`/`-Infinity` fibre gave NaN. C3: `'fat'` in `groups`, grain+fat gave variety 0.4.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.1, 2.3, 2.4, 2.5_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Corrections at or above the band, no-estimate items, and well-formed balance days
  - **IMPORTANT**: Follow observation-first methodology
  - Observe on UNFIXED code: model 500 kcal with stored 300 gives the full correction and `remembered: true`. Stored 299 currently also gives full (this is the buggy case and is NOT preserved).
  - Observe on UNFIXED code: model kcal 0 with stored 40 gives kcal 40 and `remembered: true`.
  - Observe on UNFIXED code: an item with no memory match comes back unchanged apart from `seenAs`.
  - Observe on UNFIXED code: `bbox`, `id` and `seenAs` are kept, `confidence` is `max(it.confidence, 0.9)`, inputs are not mutated, and applying twice equals applying once.
  - Observe on UNFIXED code: `computeBalance` on finite, non-negative inputs with no `fat` item returns the same values as the reference copy.
  - Write property-based tests (fast-check) for `NOT C1`: stored kcal in `[ceil(0.6 * model), 3000]`, or model kcal 0, gives the full correction with `remembered: true`. Cover metadata (`bbox`, `id`, `seenAs`, confidence, no mutation), idempotence with memory both above and below the band (below-band idempotence is expected to hold once fixed, so write that variant only for the above-band memory now), and the no-match case.
  - Write property-based tests for `NOT C2 AND NOT C3`: keep a pre-fix copy of `computeBalance` in the test file as `legacyBalance`, restricted to inputs with finite non-negative numbers and no `fat`. Assert the current output equals `legacyBalance` for `veg`, `protein`, `fibre`, `variety` and `groups`. Assert that adding any item (including `fat`, `treat`, `drink`, `other`) never lowers a trait and `groups` only grows, and that changing kcal does not change the result.
  - Add an edit-down preservation test: a hand-edited item at 30% of the model estimate still makes `findOffences` report `underlogged` (requirement 3.6).
  - Keep the existing P6, R2, B2, P4 and no-stored-correction properties as part of the preservation suite and record that they pass now.
  - Run: `npx vitest run src/lib/corrections.test.ts src/lib/balance.test.ts src/lib/hunger.test.ts`
  - **EXPECTED OUTCOME**: The new preservation tests PASS on unfixed code (this confirms the baseline to preserve)
  - Mark the task complete when the tests are written, run, and passing on unfixed code.
  - **Result:** all new preservation tests passed on unfixed code, as did the existing P6, R2, R4, B2, P4 and no-stored-correction properties.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8_

- [x] 3. Fix for corrections honesty guard (name-only remembered values, safe balance inputs, five core groups)

  - [x] 3.1 Widen the `remembered` type
    - In `src/lib/types.ts`, change `FoodItem.remembered?: boolean` to `remembered?: true | 'name-only'`.
    - Run `npm run typecheck` to find any other use of the field. Existing truthy checks keep working.
    - _Bug_Condition: isBugCondition1(it, c) from design_
    - _Requirements: 2.2_

  - [x] 3.2 Guard `applyCorrections` with the honesty band
    - In `src/lib/corrections.ts`, import `UNDERLOG_RATIO` from `./hunger`.
    - Compute `const belowBand = it.kcal > 0 && c.kcal < it.kcal * UNDERLOG_RATIO`. Use this float form, not `c.kcal * 5 < it.kcal * 3`, so it agrees with `hunger.ts` and `Review.tsx`.
    - When `belowBand`, return `{ ...it, seenAs, name: c.name, group: c.group, confidence: Math.max(it.confidence, 0.9), remembered: 'name-only' }`. Otherwise keep the existing full object with `remembered: true`.
    - Do not touch manual edit paths (`ItemEditor.set`, `scaleItem`, Review).
    - _Bug_Condition: isBugCondition1(it, c) where it.kcal > 0 AND c.kcal < 0.6 * it.kcal_
    - _Expected_Behavior: out has c.name, c.group, the model's portion and numbers, remembered = 'name-only' (design Property 1)_
    - _Preservation: stored kcal at or above 60%, model kcal 0, no match, metadata, idempotence (design Property 4)_
    - _Requirements: 2.1, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

  - [x] 3.3 Sanitise numbers and fix the group list in `computeBalance`
    - In `src/lib/balance.ts`, add `const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)`.
    - Use `safe(i.protein)` and `safe(i.fibre)` in the sums. In `vegPortions`, use `const g = safe(i.grams); g > 0 ? Math.min(3, g / 80) : 1`.
    - Remove `'fat'` from `COUNTED`. Keep `groups` in order of first appearance.
    - _Bug_Condition: isBugCondition2(items) and isBugCondition3(items) from design_
    - _Expected_Behavior: finite, monotone traits in 0..1; groups subset of the five core groups (design Properties 2 and 3)_
    - _Preservation: identical output for finite, non-negative inputs with no fat item (design Property 5)_
    - _Requirements: 2.3, 2.4, 3.7, 3.8_

  - [x] 3.4 Add the name-only hint and show it in `ItemEditor`
    - In `src/copy.ts`, add `rememberedNameOnlyHint: 'Your name and portion, Morsel\'s numbers. Change them any time.'` (the shorter 62 character text from the design). Keep `remembered` and `rememberedHint` unchanged. No digit, no unit, no judgement.
    - In `src/components/ItemEditor.tsx`, set `title={item.remembered === 'name-only' ? copy.rememberedNameOnlyHint : copy.rememberedHint}` and add an `aria-label` with the same text. Keep the `chip-mem` class for both states.
    - **Changed on request:** the name-only state also gets its own chip text (`copy.rememberedNameOnly`, 'Name remembered') and a longer hint (`copy.rememberedNameOnlyHint`) instead of the shorter text above; `remembered` and `rememberedHint` are unchanged. The copy test covers both strings.
    - Add a copy test in `src/lib/logic.test.ts`: the hint has no digit, does not match `/kcal|cal|g\b/i`, and passes the existing tone/banned-word check (or a small regex list if none exists).
    - _Requirements: 2.2_

  - [x] 3.5 Update existing tests that encode the defective behavior
    - `src/lib/logic.test.ts` "remembers a meaningful edit and re-applies it": keep the 220 edit for `isMeaningfulEdit`. For the apply step use a model item at 340 kcal or less and keep the `kcal === 220` and `remembered === true` assertions. Add a second case at 380 kcal asserting name "Sourdough garlic toast", `kcal === 380`, `remembered === 'name-only'`.
    - `src/lib/corrections.test.ts` "applies a remembered correction and keeps the model bbox" (Toast 80, stored 150): confirm it still passes, and add a name-only sibling example.
    - R4 round trip: constrain the generator with `.filter(k => it.kcal === 0 || k >= it.kcal * 0.6)` or `chain`, and add a companion property for the below-band case (name and portion round trip, kcal does not).
    - R1: change `it.fails` to `it`, remove the "known gap" comment, and assert `out.kcal * 5 >= it.kcal * 3`.
    - R2 and P6: add variants with a low-kcal edit so both branches are covered.
    - Add the boundary unit test: for a range of integer model kcal values `m`, stored `ceil(0.6 * m)` gives full and `ceil(0.6 * m) - 1` gives name-only.
    - Add the integration-level tests from design: `applyCorrections` then `sumItems` against `estimateKcal` with `UNDERLOG_RATIO` does not set `underlogged` for a below-band memory, and a manual edit to 30% still does.
    - _Requirements: 2.5, 3.9_

  - [x] 3.6 Verify bug condition exploration tests now pass
    - **Property 1: Expected Behavior** - Remembered corrections stay in the honesty band, malformed numbers never lower a trait, only five core groups count
    - **IMPORTANT**: Re-run the SAME tests from task 1. Do NOT write new tests.
    - The tests from task 1 encode the expected behavior. When they pass, the expected behavior is satisfied.
    - Run: `npx vitest run src/lib/corrections.test.ts src/lib/balance.test.ts`
    - **EXPECTED OUTCOME**: Tests PASS (confirms the bugs are fixed)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [x] 3.7 Verify preservation tests still pass
    - **Property 2: Preservation** - Corrections at or above the band, no-estimate items, and well-formed balance days
    - **IMPORTANT**: Re-run the SAME tests from task 2. Do NOT write new tests.
    - Run: `npx vitest run src/lib/corrections.test.ts src/lib/balance.test.ts src/lib/hunger.test.ts src/lib/logic.test.ts`
    - **EXPECTED OUTCOME**: Tests PASS (confirms no regressions)
    - Confirm all tests still pass after the fix.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_

- [x] 4. Checkpoint - Ensure all tests pass
  - Run `npm test` and `npm run typecheck`. Both must pass with no errors.
  - Grep `src/` for remaining `it.fails` markers tied to R1 and for any other use of `remembered` that assumes a boolean.
  - Manual `npm run dev` check skipped on request (the user verifies the UI in a browser). Note: at the time `package.json` had no `typecheck` script; it now has one (`npm run typecheck`).
  - (Original step) Ask the user to run `npm run dev` for the manual check in the design (edit an item down by more than 40%, log, re-analyze the same sample, confirm the `Remembered` chip with the name-only hint, model kcal, no bites; repeat with hide-numbers on).
  - Ensure all tests pass, ask the user if questions arise.
