# Design: Corrections memory

## Overview

`src/lib/corrections.ts` is pure: it normalizes names, diffs model items against logged items to produce corrections, and applies stored corrections to fresh analysis items. `db.ts` persists corrections in their own idb-keyval store (`feed-it/corrections`, or `feed-it-demo/corrections` in demo mode). The server never sees corrections.

## Data model

`FoodItem` (with `group`, `fibre`, `confidence`, `remembered`, `modelName`) is defined in `meal-capture-analysis/design.md`.

```ts
export interface Correction {
  key: string;               // normalizeName(model name)
  modelName: string;         // as the model last said it, for display
  name: string;
  portion: string;
  kcal: number;              // the user's logged kcal for this item
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre: number;
  updatedAt: number;
  timesApplied: number;
}

export const HONEST_BAND = 0.6;

export function normalizeName(name: string): string;
export function diffCorrections(modelItems: FoodItem[], logged: FoodItem[], now: number): Correction[];
export function applyCorrections(items: FoodItem[], store: Record<string, Correction>):
  { items: FoodItem[]; applied: string[]; kcalSkipped: string[] };
```

Linking logged items back to model items: each item keeps its `id` through editing, and `modelName` is set on every model item at analysis time. `diffCorrections` pairs by `id`, ignores items without `modelName` (manual) and the whole meal when `source === "fallback"`.

## Algorithm

```
normalizeName(s) = s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
                    .replace(/[^a-z0-9]+/g, " ").trim()

applyCorrections(items, store):
  for item in items:
    c = store[normalizeName(item.modelName ?? item.name)]
    if !c: keep
    out = { ...item, name: c.name, portion: c.portion, remembered: true }
    if item.kcal > 0 and c.kcal >= HONEST_BAND * item.kcal:
      r = c.kcal / item.kcal
      out.kcal = c.kcal; scale protein_g, carbs_g, fat_g, fibre by r
    else if item.kcal > 0: kcalSkipped.push(item.id)       // show "Morsel saw more this time"
    group, bbox, confidence stay from the model
```

## Sequence

1. Review: `analyzePhoto` → raw items stored on Photo (`analysis`, `modelKcal`) → `applyCorrections(items, await db.getCorrections())` → editor state.
2. User edits or taps the badge (revert item / forget correction).
3. Feed it: Meal saved with `items` (edited) and `modelItems` (raw) → `diffCorrections(modelItems, items, now)` → `db.putCorrections(list)`.
4. Next analysis of the same food: badge shows, values prefilled.

## Interaction with honesty

The shave check in `hunger.ts` compares `sumKcal(meal.items)` with the raw `modelKcal`. Because `applyCorrections` refuses kcal below the honest band, a remembered correction cannot shave a meal on its own. The user can still type a lower value by hand; that is a normal edit and behaves as in `morsel-honesty-hunger`.

## Error handling

- Corrupt or missing corrections store → treat as empty; never block Review.
- Two items in one analysis with the same key → both get the correction.
- Correction with `kcal` 0 and model kcal > 0 → name/portion applied, kcal skipped (below band).

## Testing strategy

`src/lib/corrections.test.ts`:

- `normalizeName`: case, accents ("Crème brûlée" → "creme brulee"), punctuation, extra spaces, empty.
- `diffCorrections`: rename only, portion only, kcal only, no change (nothing stored), manual item ignored, fallback ignored, removed item ignored.
- `applyCorrections`: name/portion applied with badge; kcal applied at exactly 60%; kcal skipped at 59% with `kcalSkipped`; macros scaled; group/bbox/confidence untouched.
- fast-check properties below.

## Correctness properties

- **R1 Honesty preserved**: for any items and store, every applied kcal is ≥ 0.6 × that item's model kcal, so `applyCorrections` alone never creates a shaved meal.
- **R2 Idempotent**: `applyCorrections(applyCorrections(x).items)` equals `applyCorrections(x)` in values.
- **R3 Raw estimate untouched**: applying corrections never changes `Photo.modelKcal` or `Meal.modelItems`.
- **R4 Round trip**: for any edit within the honest band, `applyCorrections(model, diffCorrections(model, edited))` reproduces the edited name, portion, and kcal.
- **R5 Locality**: corrections never leave the device (no network call in `corrections.ts` or its callers).
