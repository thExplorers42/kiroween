# Corrections Honesty Guard Bugfix Design

## Overview

Three defects in pure logic let Morsel's behavior and looks drift from the rules in `safety.md` and `creature-rules.md`.

1. `applyCorrections` (`src/lib/corrections.ts`) copies a remembered kcal onto a fresh model item without comparing it to the model's current estimate. A stored low value can put a new meal more than 40% under the model's estimate, which `computeHunger` reads as an honesty signal. Morsel then gets hungry although the user changed nothing in that meal.
2. `computeBalance` (`src/lib/balance.ts`) sums `protein`, `fibre` and `grams` as given. Negative or non-finite values can lower a trait or produce NaN.
3. `COUNTED` in `balance.ts` includes `'fat'`, so a fat item raises variety and the belly pattern. `creature-rules.md` defines variety over veg, fruit, protein, grain and dairy.

Fix approach, kept minimal:

- In `applyCorrections`, compare the stored kcal with the model's kcal using the existing `UNDERLOG_RATIO` (0.6). If it is below the ratio, apply only `name`, `portion` and `group`, keep the model's numbers, and set `remembered: 'name-only'`. Otherwise behave as before.
- In `computeBalance`, route every numeric input through one `safe()` helper (finite and at least 0, else 0).
- Remove `'fat'` from `COUNTED`.
- Widen `FoodItem.remembered` to `true | 'name-only'`, add one hint string to `src/copy.ts`, and pick the hint in `ItemEditor`.

No code is changed by this spec document. Manual edits in Review stay unrestricted (safety rule 10). The guard only touches values applied automatically.

## Glossary

- **Bug_Condition (C)**: Inputs that trigger a defect. Three conditions: C1 (low remembered kcal), C2 (malformed numeric input to balance), C3 (a `fat` item in the day).
- **Property (P)**: The required output for inputs where C holds.
- **Preservation**: Output for inputs where C does not hold must equal the original output.
- **Honesty band**: The 40% rule. A logged total below `UNDERLOG_RATIO` (0.6) times the model estimate is an under-logged signal in `hunger.ts`.
- **Name-only remembered**: A correction applied for `name`, `portion` and `group` only. The model's numbers are kept.
- **`applyCorrections`**: Function in `src/lib/corrections.ts` that applies stored corrections to fresh model items. Called from `Review.tsx` after analysis.
- **`computeBalance`**: Function in `src/lib/balance.ts` that derives Morsel's trait levels from a day's items.
- **`UNDERLOG_RATIO`**: Exported constant in `src/lib/hunger.ts`, value 0.6.

## Bug Details

### Bug Condition

Bug 1 appears when a memory entry matches an item and `c.kcal` is below 60% of the model's `it.kcal`. `applyCorrections` never reads `it.kcal`, so it cannot notice. Bug 2 appears when any item has a negative, NaN or infinite `protein`, `fibre` or `grams`. `computeBalance` only guards falsy values (`i.protein || 0`) and does not check sign or finiteness. Bug 3 appears when any item has group `fat`, because `COUNTED` lists it.

**Formal Specification:**
```
FUNCTION isBugCondition1(it, c)
  INPUT: it of type FoodItem (model output), c of type Correction (matching memory entry)
  OUTPUT: boolean
  RETURN it.kcal > 0 AND c.kcal < 0.6 * it.kcal
END FUNCTION

FUNCTION isBugCondition2(items)
  INPUT: items of type FoodItem[]
  OUTPUT: boolean
  RETURN EXISTS i IN items:
         i.protein < 0 OR i.fibre < 0 OR i.grams < 0
         OR NOT finite(i.protein) OR NOT finite(i.fibre) OR NOT finite(i.grams)
END FUNCTION

FUNCTION isBugCondition3(items)
  INPUT: items of type FoodItem[]
  OUTPUT: boolean
  RETURN EXISTS i IN items: i.group = 'fat'
END FUNCTION
```

### Examples

- Bug 1: model returns Garlic bread at 380 kcal. Memory holds "Sourdough garlic toast" at 220 kcal (57.9%). Today the item becomes 220 kcal and the meal sits 42% under the estimate. Expected: name "Sourdough garlic toast", kcal 380, `remembered: 'name-only'`.
- Bug 1 boundary: model 500 kcal, stored 300 kcal (exactly 60%). Expected: full correction, `remembered: true`. Stored 299: name-only.
- Bug 1 no estimate: model kcal 0, stored 40. Expected: full correction (nothing to compare against).
- Bug 2: items `[{protein: 40}, {protein: -40}]`. Today protein is 0, below the 0.57 reached by the first item alone. Expected: the negative value counts as 0, so protein stays 0.57. Another case: `[{fibre: Infinity}, {fibre: -Infinity}]` gives NaN today. Expected: 1 and finite.
- Bug 3: `[{group: 'grain'}, {group: 'fat'}]` gives variety 0.4 and groups `['grain', 'fat']`. Expected: variety 0.2 and groups `['grain']`.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- Stored kcal at or above 60% of the model kcal still applies the full correction with `remembered: true` (3.1).
- Model kcal of 0 still applies the full correction (3.2).
- `bbox`, `id`, `seenAs`, `confidence = max(it.confidence, 0.9)` and input immutability hold in both branches (3.3).
- Items with no matching memory come back unchanged apart from `seenAs` (3.4).
- Applying twice equals applying once (3.5).
- Manual edits in Review below 60% are still accepted, and `hunger.ts` still reacts to them (3.6).
- For finite, non-negative inputs, `computeBalance` returns identical `veg`, `protein`, `fibre` and `variety` as before, kcal is never an input, and traits only grow when items are added (3.7, 3.8).

**Scope:**
All inputs outside C1, C2 and C3 are unaffected. This includes:
- Memory matches at or above the 60% line, or on items with model kcal 0.
- Days with only finite, non-negative numbers and no `fat` item.
- Every manual edit path in `ItemEditor` and `Review`.
- `hunger.ts`, `care.ts`, `format.ts` and the analyze API.

Note on bug 3: preservation applies to days with no `fat` item. A day that has a fat item keeps every trait except the intended change to `variety` and `groups`.

## Hypothesized Root Cause

1. **Missing guard in `applyCorrections`**: the function is a plain field copy. It never reads `it.kcal`. The 60% rule exists only in `hunger.ts` and `Review.tsx`, so remembered values bypass it. Confirmed by reading the code and by `it.fails` test R1.
2. **Weak numeric sanitising in `computeBalance`**: `i.protein || 0` handles `0`, `NaN` and `undefined` but not negatives or `-Infinity`. `+Infinity` plus `-Infinity` yields NaN, and `Math.max(0, Math.min(1, NaN))` is NaN. `vegPortions` tests `grams > 0`, so negative and NaN grams already count as one portion, but `+Infinity` counts as 3. The spec treats all malformed grams as 0 for one consistent rule.
3. **Group list drift**: `COUNTED` was written with `'fat'` while `creature-rules.md` lists five core groups. `GOALS.groups` is already 5, so the goal and the list disagreed, and the clamp hid it.
4. **Type too narrow**: `remembered?: boolean` has no way to express a partial application, so the UI cannot show a different hint.

## Correctness Properties

Property 1: Bug Condition - Remembered corrections cannot cross the honesty band

_For any_ model item with `kcal > 0` and any matching correction whose `kcal` is below 60% of the item's kcal, the fixed `applyCorrections` SHALL return an item with the correction's `name`, `portion` and `group`, the model's `grams`, `kcal`, `protein`, `carbs`, `fat` and `fibre`, and `remembered` equal to `'name-only'`, so that `out.kcal * 5 >= it.kcal * 3`.

**Validates: Requirements 2.1, 2.2, 2.5**

Property 2: Bug Condition - Malformed numbers never lower a trait

_For any_ list of items and any extra item with a negative or non-finite `protein`, `fibre` or `grams`, the fixed `computeBalance` SHALL return finite `veg`, `protein`, `fibre` and `variety` within 0 to 1 for the extended list, and none of them SHALL be lower than for the original list.

**Validates: Requirements 2.3, 2.5**

Property 3: Bug Condition - Only the five core groups count toward variety

_For any_ list of items, the fixed `computeBalance` SHALL return `groups` that is a subset of `veg`, `fruit`, `protein`, `grain`, `dairy`, and `variety` SHALL equal the variety of the same list with all `fat`, `treat`, `drink` and `other` items removed.

**Validates: Requirements 2.4, 2.5**

Property 4: Preservation - Corrections at or above the band, or with no estimate

_For any_ model item and matching correction where the model kcal is 0 or the stored kcal is at least 60% of the model kcal, the fixed `applyCorrections` SHALL produce the same result as the original function (full correction, `remembered: true`), and for any item with no matching correction SHALL return it unchanged apart from `seenAs`. In every case `bbox`, `id`, `seenAs` and the inputs SHALL be preserved, and applying twice SHALL equal applying once.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

Property 5: Preservation - Balance for well-formed days

_For any_ list of items where every `protein`, `fibre` and `grams` is finite and non-negative and no item has group `fat`, the fixed `computeBalance` SHALL produce the same result as the original function. Adding any item (including `fat`, `treat`, `drink`, `other`) SHALL NOT lower any trait, and `groups` SHALL only grow. Kcal SHALL NOT affect the result.

**Validates: Requirements 3.7, 3.8**

## Fix Implementation

### Changes Required

**File**: `src/lib/types.ts`

1. In `FoodItem`, change `remembered?: boolean` to `remembered?: true | 'name-only'`. Existing `true` values stay valid. `if (item.remembered)` checks keep working because `'name-only'` is truthy. Grep showed only `corrections.ts` and `ItemEditor.tsx` use the field, so `npm run typecheck` is the confirmation.

**File**: `src/lib/corrections.ts`

**Function**: `applyCorrections`

2. Import `UNDERLOG_RATIO` from `./hunger` (pure module, no cycle). Keep one source for the 0.6 line.
3. Compute `const belowBand = it.kcal > 0 && c.kcal < it.kcal * UNDERLOG_RATIO`. This matches how `hunger.ts` and `Review.tsx` compare (`kcal < estimate * UNDERLOG_RATIO`), so the guard and the hunger rule agree to the last bit. Do not use an integer form like `c.kcal * 5 < it.kcal * 3` in code, because it could disagree with `hunger.ts` on a float edge. The boundary unit test (stored `ceil(0.6 * m)` gives full, one less gives name-only) must pass with this form. Tests may use the integer form only for assertions on exact-60% inputs they construct themselves, such as multiples of 5.
4. When `belowBand`, return `{ ...it, seenAs, name: c.name, portion: c.portion, group: c.group, confidence: Math.max(it.confidence, 0.9), remembered: 'name-only' }`. Otherwise return the existing full object with `remembered: true`.
5. Idempotence: on a second pass the item's kcal is either the model kcal (name-only again) or the stored kcal, which is at least 60% of itself (full again). Both give the same result.

**File**: `src/lib/balance.ts`

**Function**: `computeBalance`, `vegPortions`

6. Add `const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)`.
7. Use `safe(i.protein)` and `safe(i.fibre)` in the sums. In `vegPortions`, use `const g = safe(i.grams); g > 0 ? Math.min(3, g / 80) : 1`. For finite non-negative inputs this is identical to today.
8. Remove `'fat'` from `COUNTED`. `groups` keeps its order of first appearance.

**File**: `src/copy.ts`

9. Keep `remembered: 'Remembered'` and `rememberedHint` as they are. Add:
   ```ts
   rememberedNameOnlyHint: 'Morsel used your name and portion for this, and kept its own numbers. Prefer yours? Change them any time.',
   ```
   Tone check against `tone.md`: no judgement, no banned words, no accusation, no "mistake". It is 105 characters, over the 60-character guideline, but it is a title/tooltip text, not a headline. The implementer may shorten it to "Your name and portion, Morsel's numbers. Change them any time." (62 characters). Either version contains no digit and no unit, so hide-numbers needs no special case.

**File**: `src/components/ItemEditor.tsx`

10. Pick the hint: `title={item.remembered === 'name-only' ? copy.rememberedNameOnlyHint : copy.rememberedHint}`. The chip keeps the `Remembered` label and `chip-mem` class for both states (requirement 2.2). Add `aria-label` with the same hint text so the explanation does not depend on hover, since touch users never see `title`.
11. No change to kcal inputs or `scaleItem`. The user can edit the numbers down in Review as before.

**Hide-numbers**: the new hint string has no kcal or macro number, so it is safe with hide-numbers on, with no branching. A test asserts this (below). The kcal input is already replaced by `portionWord(item.kcal)` when numbers are hidden.

### Existing Tests That Must Change

| File | Test | Why it changes | Update |
|---|---|---|---|
| `src/lib/logic.test.ts` (~line 164) | "remembers a meaningful edit and re-applies it" (Garlic bread, model 380, remembered 220) | 220 / 380 = 57.9%, below the band, so the result is name-only | Keep the 220 edit for `isMeaningfulEdit`. For the apply step, use a model item at 340 kcal or less (220 / 340 = 64.7%) and keep the `kcal === 220` and `remembered === true` assertions. Add a second case at 380 kcal that asserts name "Sourdough garlic toast", `kcal === 380` and `remembered === 'name-only'`. |
| `src/lib/corrections.test.ts` (line 41) | "applies a remembered correction and keeps the model bbox" (Toast 80 kcal, remembered 150) | 150 is above 60% of 80, so the old expectation still holds | Likely no change. Verify it passes. Add a sibling example for the name-only branch. |
| `src/lib/corrections.test.ts` (line 90) | R4 round trip, `kcal` from `fc.integer({ min: 0, max: 3000 })` | Stored kcal can be below 60% of the model kcal, so `kcal` and `remembered: true` fail | Constrain the generator: `fc.integer({ min: 0, max: 3000 }).filter(k => it.kcal === 0 \|\| k >= it.kcal * 0.6)`, or build the arbitrary with `chain`. Add a companion property for the below-band case: name and portion round trip, kcal does not. |
| `src/lib/corrections.test.ts` (line 100-ish) | `it.fails('R1 ...')` | The bug is fixed, so `it.fails` would now report a failure | Change `it.fails` to `it`, remove the "known gap" comment. R1 as written asserts `out.kcal >= 0.6 * it.kcal` and passes after the fix, with the float caveat in step 3. Prefer `out.kcal * 5 >= it.kcal * 3`. |
| `src/lib/corrections.test.ts` R2, P6 | `memoryFor` uses `kcal + 77` | Stored kcal is never below the model's, so only the full branch runs | Still valid. Add variants with a low-kcal edit so R2 and P6 also cover the name-only branch. |
| `src/lib/balance.test.ts` | B2, P4, empty day, goals | Generators are non-negative integers | No change expected. They must still pass and serve as preservation checks. |

The `it.fails` flip to `it` is a requirement of 2.5. The regression tests below must fail on the unfixed code before the code change lands.

## Testing Strategy

### Validation Approach

Two phases. First, write the regression tests and run them on the unfixed code to see them fail for the expected reasons. Then apply the fix and confirm they pass together with the existing suite. Commands: `npx vitest run src/lib/corrections.test.ts`, `npx vitest run src/lib/balance.test.ts`, `npx vitest run src/lib/logic.test.ts`, then `npm test` and `npm run typecheck`.

### Exploratory Bug Condition Checking

**Goal**: Show the three defects on the unfixed code and confirm the root causes.

**Test Plan**: Add the tests below. Run them before editing `corrections.ts` and `balance.ts`.

**Test Cases**:
1. **Below-band example**: model 380, stored 220. Expect `remembered === 'name-only'` and `kcal === 380`. Fails on unfixed code (kcal is 220, flag is `true`).
2. **Hunger end to end**: build a meal from the below-band applied item, link it to a photo with `estimateKcal` 380, and assert `computeHunger` raises no `underlogged` offence. Fails on unfixed code. This ties the fix to the safety rule rather than to the copy of a number.
3. **Negative protein**: `[mk({protein: 40}), mk({protein: -40})]` expects protein equal to that of the first item alone. Fails on unfixed code.
4. **Infinity pair**: `[mk({fibre: Infinity}), mk({fibre: -Infinity})]` expects finite fibre. Fails on unfixed code (NaN).
5. **Fat variety**: `computeBalance([mk({group: 'grain'}), mk({group: 'fat'})])` expects `groups` `['grain']`. Fails on unfixed code.

**Expected Counterexamples**:
- Applied kcal below 60% of the model kcal with `remembered: true`.
- NaN or lowered trait values from signed or infinite inputs.
- `'fat'` present in `groups`.
- Possible causes if a test passes unexpectedly: the item path is not the one we think (check `normName` key matching and `seenAs`), or `Infinity` is clamped before the sum.

### Fix Checking

**Goal**: For all inputs where C holds, the fixed functions produce the expected behavior.

**Pseudocode:**
```
FOR ALL (it, c) WHERE isBugCondition1(it, c) DO
  out := applyCorrections'([it], {c.key: c})[0]
  ASSERT out.name = c.name AND out.portion = c.portion AND out.group = c.group
  ASSERT out.grams = it.grams AND out.kcal = it.kcal AND out.protein = it.protein
         AND out.carbs = it.carbs AND out.fat = it.fat AND out.fibre = it.fibre
  ASSERT out.remembered = 'name-only'
  ASSERT out.kcal * 5 >= it.kcal * 3
END FOR

FOR ALL (items, extra) WHERE isBugCondition2([extra]) DO
  a := computeBalance'(items); b := computeBalance'(items + [extra])
  ASSERT b.veg >= a.veg AND b.protein >= a.protein AND b.fibre >= a.fibre AND b.variety >= a.variety
  ASSERT all four of b are finite AND within 0..1
END FOR

FOR ALL items WHERE isBugCondition3(items) DO
  b := computeBalance'(items)
  ASSERT b.groups SUBSET OF {veg, fruit, protein, grain, dairy}
  ASSERT b.variety = computeBalance'(items WITHOUT group 'fat').variety
END FOR
```

### Preservation Checking

**Goal**: For all inputs where C does not hold, the fixed functions match the original.

**Pseudocode:**
```
FOR ALL X WHERE NOT isBugCondition1(X) DO
  ASSERT applyCorrections(X) = applyCorrections'(X)
END FOR
FOR ALL items WHERE NOT isBugCondition2(items) AND NOT isBugCondition3(items) DO
  ASSERT computeBalance(items) = computeBalance'(items)
END FOR
```

**Testing Approach**: Property-based testing with fast-check, because the input space (kcal pairs around the boundary, signed doubles, group mixes) is wide and boundaries are easy to miss by hand.

**Test Plan**: Run the existing `corrections.test.ts` and `balance.test.ts` properties (P6, R2, B2, P4, the "no stored correction" property) against the unfixed code first and record that they pass. Keep them as the preservation suite. For `computeBalance`, keep a copy of the pre-fix function inside the test file as a reference implementation (`legacyBalance`, with `fat` removed from its group list only for the group comparison, or restricted to inputs with no `fat`) and compare outputs on well-formed inputs.

**Test Cases**:
1. **Above-band and zero-estimate**: stored kcal in `[ceil(0.6 * model), 3000]` or model kcal 0 gives the full correction with `remembered: true`.
2. **Metadata**: `bbox`, `id`, `seenAs`, `confidence >= 0.9` and no mutation hold in both branches.
3. **Idempotence**: applying twice equals applying once, with memory generated both above and below the band.
4. **Well-formed balance equality**: for non-negative finite inputs with no `fat`, fixed output equals the legacy reference.

### Unit Tests

- Boundary: for a range of integer model kcal values, stored kcal `ceil(0.6 * m)` gives full and `ceil(0.6 * m) - 1` gives name-only. This is the test that decides between the float compare and the integer compare in step 3.
- Model kcal 0 with stored kcal 40 gives full, `remembered: true`.
- Name-only keeps the model's `grams`, `carbs`, `fat`, `fibre`, `protein`.
- `computeBalance`: negative protein, negative fibre, negative and NaN and Infinity grams, `Infinity - Infinity` pair, a lone `fat` item gives empty `groups` and variety 0.
- Copy: `copy.rememberedNameOnlyHint` has no digit and does not match `/kcal|cal|g\b/i`. It does not match the tone.md banned-word list (reuse the existing copy lint test if one exists, otherwise a small regex list in `logic.test.ts`).
- Hide-numbers: render-free check on the strings. Component-level rendering is not tested because the repo has no React test setup. The string-level test covers the requirement that the hint carries no kcal or macro number.

### Property-Based Tests

- Property 1: `itemArb` with `kcal > 0`, a correction with stored kcal in `[0, ceil(0.6 * kcal) - 1]`. Assert name-only fields, model numbers kept, flag, and `out.kcal * 5 >= it.kcal * 3`.
- Property 2: items from the existing `itemsArb`, extra with `fc.oneof(fc.double({ max: -0.0001 }), fc.constant(NaN), fc.constant(Infinity), fc.constant(-Infinity))` injected into one or more of `protein`, `fibre`, `grams`. Assert monotone, finite, within 0 to 1.
- Property 3: `itemsArb` including `fat`. Assert `groups` subset of the core five and variety equals variety with non-core items filtered out.
- Properties 4 and 5: the existing P6, R2, B2, P4 and "no stored correction" properties, extended so memory covers both branches.
- Hunger link: for any item and low correction, a meal built from the applied item with `estimateKcal` equal to the model kcal never yields an `underlogged` offence from `findOffences`.

### Integration Tests

- Review flow at logic level: `applyCorrections(analysis.items, memory)` then `sumItems` against `estimateKcal` with `UNDERLOG_RATIO`, as `Review.tsx` does. A below-band memory must not set `underlogged`.
- Edit-down still works: take a name-only item, set kcal to 30% of the model's estimate by hand (a plain object update, as `ItemEditor.set` does), and assert `findOffences` still reports `underlogged`. This covers 3.6, since the guard must not block manual edits.
- Manual check in the browser after implementation (`npm run dev`, run by the user): log a meal, edit one item down by more than 40%, log, re-analyze the same sample, confirm the `Remembered` chip shows with the name-only hint, kcal is the model's, and Morsel does not bite. Repeat with hide-numbers on and confirm no number appears in the hint.
