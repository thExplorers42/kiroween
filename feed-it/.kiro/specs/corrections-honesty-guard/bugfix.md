# Bugfix Requirements Document

## Introduction

Property tests found three defects in the pure logic that decides what Morsel sees and how it looks.

1. **Remembered corrections bypass the honesty band.** `applyCorrections` copies a remembered kcal onto a fresh model item without comparing it to the model's current estimate. A remembered low value can land a new meal more than 40% under the model's estimate. `computeHunger` treats that as an honesty signal, so Morsel silently gets hungry and bites the gallery, and the "remembered" feature quietly teaches the user to shave portions. The `it.fails` case R1 in `src/lib/corrections.test.ts` documents this gap.
2. **Malformed numbers can lower a trait.** `computeBalance` sums `protein`, `fibre` and `grams` as given. A negative or non-finite value lowers a trait when the item is added, which breaks the "traits only add" rule in `creature-rules.md`.
3. **Fats count toward variety.** `COUNTED` in `balance.ts` includes `'fat'`, so a fat item raises variety and the belly pattern. `creature-rules.md` defines variety over veg, fruit, protein, grain and dairy only.

Safety rules at stake (`.kiro/steering/safety.md`):

- Hard rule 1: hunger never comes from low intake. Bug 1 lets stored low numbers push a meal across the 40% line without the user editing anything in that meal.
- Hard rule 8: appearance is balance, not body, and traits only add. Bugs 2 and 3 break the monotone rule and the group definition.
- Hard rule 10: editing down is allowed and copy offers the original estimate back without accusation. The fix must not block manual edits in Review, and the new copy must follow `tone.md`.
- Review checklist: "Can any code path raise hunger because the user ate little?" and "Can any input make Morsel look thinner, smaller, sicker, or sadder?" must both be no.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a remembered correction exists for an item and its stored kcal is below 60% of the model's current kcal for that item (model kcal greater than 0) THEN the system copies the stored kcal, grams, protein, carbs, fat and fibre onto the item, so the meal can sit more than 40% under the model's estimate and Morsel becomes hungry without the user editing that meal.

1.2 WHEN such a low remembered correction is applied THEN the system marks the item `remembered: true` and shows the hint "You corrected this before, so Morsel used your version.", with no indication that the numbers differ sharply from the model's.

1.3 WHEN any item passed to `computeBalance` has a negative `protein`, `fibre` or `grams` value, or a non-finite one (NaN, Infinity) THEN the system adds that value into the sums, so the item can lower or corrupt the protein, fibre or veg axis (NaN propagates to the clamp result).

1.4 WHEN an item with group `fat` is passed to `computeBalance` THEN the system counts `fat` as a distinct core group, so `variety` rises and `groups` contains `'fat'`, although fats are not a core group in `creature-rules.md`.

### Expected Behavior (Correct)

2.1 WHEN a remembered correction exists for an item, the model's current kcal is greater than 0, and the stored kcal is below 60% of the model's current kcal THEN the system SHALL apply only `name` and `group` from the correction, SHALL keep the model's `portion`, `grams`, `kcal`, `protein`, `carbs`, `fat` and `fibre`, and SHALL set `remembered: 'name-only'`.

2.2 WHEN an item has `remembered: 'name-only'` THEN the system SHALL show a distinct remembered hint in `src/copy.ts` that says Morsel used the remembered name and kept the model's portion and numbers, offers the user their own numbers as an easy manual edit, and contains no accusation, warning or restriction framing (`tone.md`). The `Remembered` chip SHALL still render. With hide-numbers on, the hint SHALL contain no kcal or macro value. The `remembered` type in `src/lib/types.ts` SHALL be widened from `boolean` to `true | 'name-only'`.

2.3 WHEN any item passed to `computeBalance` has a negative or non-finite `protein`, `fibre` or `grams` value THEN the system SHALL treat that value as 0, so no single item can lower any trait.

2.4 WHEN `computeBalance` builds `groups` and `variety` THEN the system SHALL count only `veg`, `fruit`, `protein`, `grain` and `dairy`, and `Balance.groups` SHALL contain only those groups. Items of group `fat`, `treat`, `drink` or `other` SHALL contribute nothing to `groups` and `variety`.

2.5 WHEN the fix is complete THEN the test suite SHALL include regression tests that fail on the unfixed code and pass after the fix, for each of: the 60% boundary and name-only flag (including the stored-kcal-exactly-60% case and the model-kcal-0 case), idempotence of applying twice, negative and non-finite protein, fibre and grams, and `fat` not counting toward `groups` or `variety`. The `it.fails` marker on R1 SHALL be removed so R1 runs as a normal passing test.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a remembered correction exists and its stored kcal is at least 60% of the model's current kcal THEN the system SHALL CONTINUE TO apply the full correction (name, portion, grams, kcal, protein, carbs, fat, fibre, group) and set `remembered: true`.

3.2 WHEN the model's current kcal for an item is 0 THEN the system SHALL CONTINUE TO apply the full correction, since there is no estimate to compare against, and set `remembered: true`.

3.3 WHEN a correction is applied, fully or name-only, THEN the system SHALL CONTINUE TO keep the model's `bbox` and `id`, set `seenAs` to the original model name, set `confidence` to `max(it.confidence, 0.9)`, and leave the input array and items unmutated.

3.4 WHEN no remembered correction matches an item THEN the system SHALL CONTINUE TO return it unchanged apart from `seenAs`.

3.5 WHEN `applyCorrections` is applied twice with the same memory THEN the system SHALL CONTINUE TO return the same result as applying it once.

3.6 WHEN the user edits an item's kcal, grams or macros down in Review, including below 60% of the model's estimate THEN the system SHALL CONTINUE TO accept the edit (safety rule 10). The guard applies only to remembered values applied automatically, and the hunger rule SHALL CONTINUE TO work as defined in `hunger.ts`: kcal typed below 60% of the model's seen kcal (`seenKcal`, which follows the portion chips and removed items) counts as under-logging.

3.7 WHEN all `protein`, `fibre` and `grams` values are finite and non-negative THEN `computeBalance` SHALL CONTINUE TO return exactly the same `veg`, `protein`, `fibre` and `variety` values as before, and kcal SHALL CONTINUE TO be never an input.

3.8 WHEN any item is added to a day's list THEN `computeBalance` SHALL CONTINUE TO never lower any trait (`veg`, `protein`, `fibre`, `variety`) and `groups` SHALL CONTINUE TO only grow, including when the added item is a `fat`, `treat`, `drink` or `other` item.

3.9 WHEN the existing tests in `corrections.test.ts`, `balance.test.ts` and `logic.test.ts` run THEN they SHALL CONTINUE TO pass, except where they encode the defective behavior: the "applies a remembered correction" example and R4 in `corrections.test.ts`, and the "Garlic bread" example in `logic.test.ts` (model 380 kcal, remembered 220 kcal, which is 57.9% and now falls below the 60% boundary) SHALL be updated to the corrected expectations or constrained to values at or above 60%.

## Bug Condition (Methodology)

```pascal
// Bug 1: remembered correction bypasses the honesty band
FUNCTION isBugCondition1(it, c)
  INPUT: it of type FoodItem (model output), c of type Correction (matching memory entry)
  OUTPUT: boolean
  RETURN it.kcal > 0 AND c.kcal < 0.6 * it.kcal
END FUNCTION

// Property: Fix Checking (Bug 1)
FOR ALL (it, c) WHERE isBugCondition1(it, c) DO
  out ← applyCorrections'([it], {c.key: c})[0]
  ASSERT out.name = c.name AND out.portion = it.portion AND out.group = c.group
  ASSERT out.grams = it.grams AND out.kcal = it.kcal AND out.protein = it.protein
         AND out.carbs = it.carbs AND out.fat = it.fat AND out.fibre = it.fibre
  ASSERT out.remembered = 'name-only'
  ASSERT out.kcal >= 0.6 * it.kcal
END FOR

// Bug 2: malformed numeric inputs
FUNCTION isBugCondition2(items)
  RETURN EXISTS i IN items: i.protein < 0 OR i.fibre < 0 OR i.grams < 0
         OR NOT finite(i.protein) OR NOT finite(i.fibre) OR NOT finite(i.grams)
END FUNCTION

// Property: Fix Checking (Bug 2)
FOR ALL (items, extra) WHERE isBugCondition2([extra]) DO
  a ← computeBalance'(items); b ← computeBalance'(items + [extra])
  ASSERT b.veg >= a.veg AND b.protein >= a.protein AND b.fibre >= a.fibre
         AND b.variety >= a.variety
  ASSERT all of b.veg, b.protein, b.fibre, b.variety are finite and within 0..1
END FOR

// Bug 3: non-core group counted
FUNCTION isBugCondition3(items)
  RETURN EXISTS i IN items: i.group = 'fat'
END FUNCTION

// Property: Fix Checking (Bug 3)
FOR ALL items WHERE isBugCondition3(items) DO
  b ← computeBalance'(items)
  ASSERT b.groups SUBSET OF {veg, fruit, protein, grain, dairy}
  ASSERT b.variety = computeBalance'(items WITHOUT group 'fat').variety
END FOR

// Property: Preservation Checking (all three)
FOR ALL X WHERE NOT isBugCondition1/2/3(X) DO
  ASSERT F(X) = F'(X)   // applyCorrections and computeBalance outputs identical
END FOR
```

`F` is the current `applyCorrections` and `computeBalance`. `F'` is the fixed version. Preservation for bug 3 is limited to inputs with no `fat` item. A day that contains a fat item and other groups keeps every trait except the change in `variety` and `groups` that the fix intends.


> Review note (human/Claude Code, after Kiro executed this spec): Kiro's own summary flagged that applying the remembered *portion* text alongside the model's numbers was inconsistent. 2.1 was amended so the portion also stays the model's; tests updated to match.
