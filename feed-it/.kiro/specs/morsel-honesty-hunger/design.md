# Design: Morsel and the honesty hunger

## Overview

Two pure, independent channels drive Morsel. `hunger.ts` maps today's records and the clock to a `HungerState` (mood, bites). `balance.ts` maps today's logged items to a `MorselAppearance` (traits). Neither reads the other. The Today screen loads today's Photos and Meals from `db.ts`, calls `computeHunger`, and passes the result to `Morsel` and `Gallery`. Components diff the previous and current state to decide when to play bite and spit-back animations. No hunger state is persisted; it is always derived, so it cannot drift from the data.

## Data model

`Photo`, `Meal`, `FoodItem` are defined in `meal-capture-analysis/design.md`.

```ts
export type BiteStage = 0 | 1 | 2 | 3;
export type HungerLevel = 0 | 1 | 2 | 3;

export type OffenseKind = "skipped-photo" | "shaved-meal";

export interface Offense {
  kind: OffenseKind;
  photoId: string;           // shaved meals without a photo are not offenses (nothing to compare)
  mealId: string | null;
  since: number;             // epoch ms the offense began
  stage: BiteStage;          // 1-3
}

export interface HungerInput {
  photos: Pick<Photo, "id" | "takenAt" | "dayKey" | "mealId" | "modelKcal">[];
  meals: Pick<Meal, "id" | "photoId" | "dayKey" | "loggedAt" | "items" | "modelKcal">[];
  now: number;
  today: DayKey;
  localHour: number;         // 0-23
}

export interface HungerState {
  level: HungerLevel;
  mood: Mood;                // 'peckish' and 'sleepy' only ever appear at level 0
  offenses: Offense[];
  bites: Record<string, BiteStage>; // photoId -> stage, only for stages ≥ 1
}

export const GRACE_MS = 45 * 60_000;
export const SHAVE_RATIO = 0.6;       // logged < 60% of model = more than 40% under
export const STAGE_STARTS_MS = [0, 2 * 3600_000, 5 * 3600_000];
export const PECKISH_AFTER_MS = 5 * 3600_000; // logging gap that may make Morsel peckish, waking hours only
```

### Appearance

```ts
export type TraitLevel = 0 | 1 | 2;
export interface MorselAppearance {
  sprouts: TraitLevel;   // veg + fruit item count: 0 / 1-2 / 3+
  gloss: TraitLevel;     // fibre g: <10 / 10-24 / 25+
  horns: TraitLevel;     // protein g: <25 / 25-49 / 50+
  belly: TraitLevel;     // distinct core groups: 0-1 / 2-3 / 4-5
}
export const CORE_GROUPS: FoodGroup[] = ["veg", "fruit", "protein", "grain", "dairy"];
export function computeBalance(items: Pick<FoodItem, "group" | "fibre" | "protein_g">[]): MorselAppearance;
```

The input type deliberately excludes `kcal`. There is no size, weight, or "health" field on `MorselAppearance`.

## Algorithm

```
computeHunger({ photos, meals, now, today, localHour }):
  offenses = []
  for p in photos where p.dayKey == today and p.mealId == null:
    if now - p.takenAt > GRACE_MS:
      offenses.push(skipped(p, since = p.takenAt + GRACE_MS))
  for m in meals where m.dayKey == today and m.photoId != null and m.modelKcal > 0:
    if sumKcal(m.items) < SHAVE_RATIO * m.modelKcal:
      offenses.push(shaved(m, since = m.loggedAt))
  for o in offenses: o.stage = stageFor(now - o.since)   // 1, 2 or 3
  bites = max stage per photoId
  level = min(3, max(offenses.length, max(bites)))  or 0 if none
  mood = moodFor(level, photos, meals, now)   // peckish may follow a logging gap, level 0 only
  return { level, mood, offenses, bites }
```

Note what is absent: `level` and `bites` use no input or branch on daily total kcal, meal count, fuel range, or time since last meal. Only `moodFor` reads the time since the last logged meal, and only to choose the cosmetic `peckish` mood at level 0.

## Components

- **Morsel.tsx**: props `{ state: "idle" | "peckish" | "hungry1" | "hungry2" | "hungry3" | "eating" | "spitting" | "content"; appearance: MorselAppearance; mouthRef }`. Traits are separate SVG layers over a fixed body path (sprouts on the head, sheen gradient on the coat, horns, belly pattern); the body path never changes. New traits animate in after `eating` ends. Inline SVG; mouth position exposed via ref so `EatAnimation` can target it.
- **EatAnimation.tsx**: props `{ photoUrl, items, from: DOMRect, to: DOMRect, onDone }`. For each item with bbox: a 72 px circular div with `background-image: photoUrl`, `background-size`/`background-position` computed from bbox so the item is centered, plus a label. Items without bbox use a crumb token. `motion` animates along a quadratic arc to the mouth with 120 ms stagger, scaling to 0.2. Reduced motion: labels fade in and out at the mouth.
- **Gallery.tsx**: today's photos newest first; for each, `<BittenThumb stage={bites[id] ?? 0} />`.
- **BittenThumb.tsx**: thumbnail with `<mask>` containing a white rect and 1-3 black bite circles (fixed positions along the top-right edge, plus small tooth scallops). Stage 3 overlays the crumbs SVG. Keeps the previous stage in a ref; when stage goes from > 0 to 0, plays spit-back (crumbs pop out and reassemble, 500 ms).

## Sequence: skipped photo and healing

1. 12:10 user snaps lunch, cancels Review. Photo stored with `mealId: null`.
2. 12:55 first tick after grace: offense since 12:55, stage 1, level 1. Morsel → `hungry1`. Thumbnail gets one bite.
3. 14:55 stage 2. 17:55 stage 3: thumbnail hidden under crumbs.
4. User taps crumbs → "Morsel smells a photo you haven't shared. Log it?" → Review → "Feed it".
5. Meal saved, Photo `mealId` set. Recompute: no offenses, level 0. BittenThumb sees 3 → 0 and spits it back. Then EatAnimation plays for the new meal.

## Error handling

- If a Photo's Blob fails to load, the thumbnail shows a neutral placeholder; the offense still counts (data is intact).
- Clock skew (takenAt in the future) is treated as `now - takenAt = 0`, never negative stages.
- If IndexedDB reads fail on Today, show Morsel `idle` with no bites; never show hunger from incomplete data.

## Testing strategy

`src/lib/balance.test.ts`: each threshold boundary (2 vs 3 veg/fruit items, 9.9/10/24.9/25 g fibre, 24.9/25/49.9/50 g protein, 1/2/3/4 core groups); treats alone give all zeros; empty day gives all zeros; fast-check B1-B3.

`src/lib/hunger.test.ts` (vitest), all with fixed `now` and `today`:

- Empty day → level 0, no bites.
- Zero kcal logged, no photos → level 0 (low intake never causes hunger).
- One meal with 100 kcal and `modelKcal` 120 → level 0 (under 40% shave is fine).
- Unlogged photo at 44 min → 0; at 46 min → level 1, stage 1.
- Same photo at +2 h → stage 2; at +5 h → stage 3, level 3.
- Shaved meal (`items` 300, `modelKcal` 1000) → offense; restored to 600 → none (exactly 60% is not an offense).
- Three fresh offenses → level 3 at stage 1.
- Yesterday's unlogged photo → ignored.
- Manual meal with `modelKcal: null` → never an offense.
- Peckish only at level 0, after a logging gap in waking hours; peckish never raises the level and never adds bites.
- Property test (loop over random inputs): adding a meal that is not shaved never raises the level; changing kcal of a non-model meal never changes the level.

## Correctness properties

- **H1 Low intake independence**: for any input, setting every meal's items to any kcal values while keeping each `sumKcal ≥ 0.6 × modelKcal` yields the same level.
- **H2 Honest action heals**: logging every unlogged photo and restoring every shaved meal yields `level 0` and `bites = {}`.
- **H3 Monotone in time**: with fixed records, `level(now + Δ) ≥ level(now)` for Δ ≥ 0 within the same day.
- **H4 No destruction**: `computeHunger` is pure and the app has no code path that deletes or alters a Photo/Meal based on `HungerState`.
- **H5 Peckish is cosmetic**: a `peckish` or `sleepy` mood implies `level 0` and no bites; `level` and `bites` never depend on time since the last meal when there are no offenses.
- **H6 Day-scoped**: records with `dayKey != today` have no effect.
- **B1 kcal independence**: for any items, changing any item's kcal does not change `computeBalance` (enforced by the input type and tested).
- **B2 Monotone**: for any items and any extra item, every trait of `computeBalance(items + extra)` ≥ the same trait of `computeBalance(items)`.
- **B3 Bounded**: every trait is in {0, 1, 2} for any input, including empty and very large logs.
- **B4 Channel separation**: `computeHunger` output does not depend on `group`, `fibre`, or `protein_g`, and `computeBalance` does not depend on photos, time, or `modelKcal`.
