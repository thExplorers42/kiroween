# Design: Corrections memory

## Overview

`src/lib/corrections.ts` is pure: it normalizes names, decides whether an edit is worth remembering, builds a `Correction`, and applies stored corrections to fresh analysis items. Persistence is in `store.tsx` and `db.ts`: corrections live under the `corrections` key of the single `feed-it` store. The server never sees corrections.

## Data model

`FoodItem` and `Correction` are in `src/lib/types.ts`. `FoodItem` carries `seenAs`, `seenKcal` and `remembered?: true | 'name-only'`.

```ts
export interface Correction {
  key: string; name: string; portion: string; grams: number; kcal: number
  protein: number; carbs: number; fat: number; fibre: number
  group: FoodGroup; uses: number; updatedAt: number
}
// corrections.ts
normName(s): string
isMeaningfulEdit(original: FoodItem, edited: FoodItem): boolean
toCorrection(seenAs: string, item: FoodItem, prev?: Correction): Correction   // uses = prev.uses + 1, updatedAt = Date.now()
applyCorrections(items: FoodItem[], memory: Record<string, Correction>): FoodItem[]
```

## Algorithm

```
normName(s) = lowercase, drop (...) text, keep a-z0-9 and spaces, drop filler words, drop plural "s", collapse spaces
              if that is empty: s.toLowerCase() with spaces collapsed

applyCorrections(items, memory):
  for it in items:
    seenAs = it.seenAs ?? it.name
    c = memory[normName(seenAs)]
    if no c: return { ...it, seenAs }
    belowBand = it.kcal > 0 and c.kcal < it.kcal * UNDERLOG_RATIO
    if belowBand: { ...it, seenAs, name: c.name, group: c.group, confidence: max(it.confidence, 0.9), remembered: 'name-only' }
    else:         { ...it, seenAs, name, portion, grams, kcal, protein, carbs, fat, fibre, group from c,
                    confidence: max(it.confidence, 0.9), remembered: true }

isMeaningfulEdit: normName differs, or trimmed portion differs, or |edited.kcal - original.kcal| / max(1, original.kcal) > 0.1
```

## Sequence

1. `analyzePhoto` returns items with fresh ids and `seenAs` set to the model's name.
2. Review sets `seenKcal = kcal` for model and sample items, runs `applyCorrections(items, store.corrections)` and keeps the result as `original`.
3. The user edits. Chips and removals change `seenKcal` and the list; typed kcal does not.
4. "Feed Morsel" calls `logMeal({ items, original, estimateKcal })`. For each logged item with a `seenAs` and a matching original by `id`, a meaningful edit stores `toCorrection(...)` under `normName(seenAs)`.
5. The next analysis of the same food shows the chip with the remembered values.

## Interaction with honesty

`seenKcal` is set before corrections are applied, so it is always the model's own kcal. Because `applyCorrections` refuses kcal below the honest band, a remembered correction cannot put a meal under 60% of the estimate on its own. The user can still type a lower value by hand; that is a normal edit and behaves as in `morsel-honesty-hunger`.

## Error handling

- Missing corrections in storage load as `{}`; a failed first read never overwrites storage.
- Two items in one analysis with the same key both get the correction.
- A correction with kcal 0 and a model kcal above 0 is below the band: name and group are applied, numbers are kept.
- A model item with kcal 0 gets the full correction.

## Testing strategy

`src/lib/corrections.test.ts` and `logic.test.ts`: `normName` folding; apply keeps bbox, id and `seenAs`; 60% boundary (`ceil(0.6 × m)` is full, one less is name-only); name-only keeps the model's numbers and portion; idempotence; round trip within the band; applied kcal never below 60% of the model's; name-only hint has no digits or units; meaningful-edit threshold; a hand edit to 30% of the estimate is still under-logged.

## Correctness properties

- **R1 Honesty preserved**: every applied kcal is at least 0.6 × the model's kcal for that item.
- **R2 Idempotent**: applying twice equals applying once, in both branches.
- **R3 Estimate untouched**: applying corrections never changes `seenKcal`, `bbox`, `id` or `seenAs`.
- **R4 Round trip**: for an edit within the honest band, storing then applying reproduces the edited name, portion and kcal; below the band, the name round trips and the numbers stay the model's.
- **R5 Locality**: corrections never leave the device (no network call in `corrections.ts` or `store.tsx`).
