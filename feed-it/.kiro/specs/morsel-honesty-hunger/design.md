# Design: Morsel and the honesty hunger

## Overview

Two pure, independent channels drive Morsel. `hunger.ts` maps photos, meals and the clock to a `HungerState` (level, mood, offences, bites). `balance.ts` maps today's logged items to a `Balance` (four 0-1 axes and the core groups present). Neither reads the other. `store.tsx` holds photos and meals from IndexedDB plus a `now` that refreshes every 30 s, on visibility change and after every write, and derives `hunger` with `useMemo`. Today passes mood and balance to `Morsel`; the Larder and meal rows pass bite stages to `BittenThumb`. Nothing about hunger is persisted, so it cannot drift from the data.

## Data model

The live types are in `src/lib/types.ts`: `Photo`, `Meal`, `FoodItem`, `Offence`, `HungerState`, `Mood`, `Balance`.

```ts
export type Mood = 'content' | 'full' | 'peckish' | 'hungry' | 'ravenous' | 'sleepy'
export interface Offence { kind: 'unlogged' | 'underlogged'; photoId: string; since: number }
export interface HungerState {
  level: 0 | 1 | 2 | 3
  mood: Mood
  offences: Offence[]                    // oldest first
  bites: Record<string, 1 | 2 | 3>       // photoId -> stage, only photos being nibbled
}
export interface Balance { veg: number; protein: number; fibre: number; variety: number; groups: FoodGroup[] }

// hunger.ts
export const GRACE_MS = 45 * 60 * 1000
export const UNDERLOG_RATIO = 0.6
export const WINDOW_MS = 36 * 60 * 60 * 1000
// private: FED_RECENTLY_MS = 90 min, PECKISH_AFTER_MS = 5 h
// balance.ts
export const GOALS = { vegPortions: 4, proteinG: 70, fibreG: 25, groups: 5 }
```

The honesty reference is on the item and the meal:

- `FoodItem.seenKcal`: set to the model's `kcal` when Review receives an analysis (`i.seenKcal ?? i.kcal`; sample analyses set it too). `scaleItem` in `ItemEditor` sets `seenKcal = round(base.seenKcal × chip)` together with the scaled kcal. Typing kcal does not touch it.
- `Meal.estimateKcal`: Review passes `seenEstimate(items)` (sum of positive `seenKcal` over the remaining items) to `logMeal`. A value of 0 is stored as `undefined`.
- Offline placeholders carry no `seenKcal` and `estimateKcal: 0`, and hand-added items carry no `seenKcal`, so neither can trigger the check.

## Algorithm

```
findOffences(photos, meals, now):
  for p in photos:
    skip if now - p.takenAt > WINDOW_MS, or p.takenAt > now, or p.released
    if no p.mealId:
      if now - p.takenAt > GRACE_MS: offence(unlogged, since = takenAt + GRACE_MS)
      continue
    meal = meals[p.mealId]
    skip if no meal, or no meal.estimateKcal, or meal.estimateKcal < 150
    if sum(meal.items.kcal) < meal.estimateKcal * UNDERLOG_RATIO:
      offence(underlogged, since = meal.loggedAt)
  sort by since ascending

computeHunger(photos, meals, now):
  offences = findOffences(...)
  hours = (now - offences[0].since) / 1h            (0 offences: level 0)
  level = min(3, offences.length + (hours > 3 ? 1 : 0))
  victims = photos not offending, not released, newest first, take level * 2
  for victim at rank i: stage = clamp(1..3, level - floor(i / 2) + (i == 0 and hours > 1 ? 1 : 0))
  mood = moodFor(level, photos, meals, now)

moodFor(level, ...):
  level >= 2 -> ravenous; level 1 -> hungry
  last meal < 90 min ago -> full
  hour >= 23 or < 6 -> sleepy
  hour >= 10 and (nothing logged or photographed today, or last meal > 5 h ago) -> peckish
  else content

seenEstimate(items) = round(sum of positive seenKcal)
looksUnderlogged(items) = seenEstimate >= 150 and sum(kcal) < seenEstimate * UNDERLOG_RATIO
```

`level` and `bites` use no input or branch on daily total kcal, meal count, the daily target, or time since last meal. Only `moodFor` reads the time since the last logged meal, and only to pick a cosmetic mood at level 0. Victims may be on any day and may be logged photos; the bite is a mask on the thumbnail only.

Balance:

```
vegPortions(items) = sum over veg and fruit items of (grams > 0 ? min(3, grams / 80) : 1)
computeBalance(items):
  veg = clamp01(vegPortions / 4)
  protein = clamp01(sum safe(protein) / 70)
  fibre = clamp01(sum safe(fibre) / 25)
  groups = distinct item groups that are veg, fruit, protein, grain or dairy, in order of first appearance
  variety = clamp01(groups.length / 5)
safe(n) = n if finite and > 0, else 0
```

## Components

- **Morsel.tsx**: props `{ mood, balance, chewing?, mouthOpen?, size?, look?, label? }`. Fixed body path; sprouts (0-3 from `veg`), horns and coat sheen (from `protein`, `fibre`), belly spots (one per group in `balance.groups`, up to 6). Blinks on a timer. `role="img"`, `aria-label` is `label` or `Morsel, <mood>`.
- **EatAnimation.tsx**: props `{ event, width, height, mouth, reduced, onBite, onDone }`. Uses `motion` to drop the plate and arc each item's `FoodCrop` (with its name label) into the mouth; `onBite(i)` lets Today grow the balance bite by bite. The layer is `aria-hidden` and `pointer-events: none`.
- **FoodCrop.tsx**: circular crop of a bbox from the photo (default crop of the middle when `bbox` is null).
- **BittenThumb.tsx**: SVG mask with 1, 2 or 4 bites for stages 1-3, scallops seeded from the photo id, crumbs, and an "Eaten" label at stage 3.
- **Larder.tsx**: all photos grouped by day, newest first, with `BittenThumb`, an "Unfed" tag on offending photos, and a card when anything is bitten.
- **Today.tsx**: lists offences with a "Log it" / "Check portions" button, shows the mood line, balance meters and today's meals.
- **App.tsx**: when `hunger.level` drops it sets `spitting` for 1.4 s (a CSS animation on the hero) and shows the `copy.healed` toast for 3.2 s.

## Sequence: skipped photo and healing

1. 12:10 user snaps lunch and closes Review. Photo stored with no `mealId`.
2. 12:55 the next tick after the grace period: one `unlogged` offence, level 1, Morsel `hungry`. The two newest other photos get stage 1-2 bites.
3. After 3 hours the level is 2 (`ravenous`) and up to four photos are bitten.
4. User taps the offence on Today or the Larder card → Review → "Feed Morsel".
5. Photo gets its `mealId`. The next derivation has no offences, level 0, bites `{}`. App.tsx sees the level drop, Morsel spits and the toast shows. Then the eat animation plays.

## Error handling

- If a Photo's Blob fails to load, `usePhotoURL` yields no URL and the thumbnail shows a neutral rectangle; the offence still counts.
- A photo with `takenAt` in the future is skipped.
- If IndexedDB cannot be read, `loadAll` returns empty data, `storageOk` is false, a warning banner shows, and `save` refuses to overwrite storage. No hunger is derived from empty data.

## Testing strategy

`src/lib/hunger.test.ts`, `logic.test.ts` and `honesty-estimate.test.ts` use fixed `now` values:

- Empty day and zero kcal with no photos give level 0.
- Unlogged photo at 44 min is fine, at 46 min is an offence; photos past 36 h are ignored.
- 60% of the estimate is honest, just under is not; estimates under 150 are skipped.
- Level equals offences, plus one once the oldest stood 3 h, capped at 3.
- Bites never land on the offending photo, are valid stages, and heal when the photo is logged.
- ×0.5 chips and removed items never look under-logged; typed kcal under 60% of seen does; items without `seenKcal` never do.
- Peckish and sleepy imply level 0 and no bites; level and bites ignore time since the last meal.
- `balance.test.ts`: empty day is zeros, goals reach exactly 1, treats add nothing, kcal never changes balance, monotone, bounded 0-1, malformed numbers and fats.

## Correctness properties

- **H1 Low intake independence**: lowering the kcal of honestly logged meals never raises hunger.
- **H2 Honest action heals**: logging every offending photo and restoring under-logged meals gives level 0 and no bites.
- **H3 Monotone in time**: with fixed records inside the window, the level never drops as time passes.
- **H4 No destruction**: `computeHunger` is pure and the app has no path that deletes or alters a Photo or Meal based on `HungerState`.
- **H5 Peckish is cosmetic**: `peckish`, `sleepy` and `full` imply level 0 and no bites, and level and bites do not depend on time since the last meal.
- **H6 Window-scoped**: photos older than 36 h have no effect.
- **H7 Declared portions are honest**: scaling an item with a chip, or removing it, never creates an `underlogged` offence.
- **B1 kcal independence**: changing any item's kcal does not change `computeBalance`.
- **B2 Monotone**: adding any item never lowers an axis, and `groups` only grows.
- **B3 Bounded**: every axis is finite and in 0-1.
- **B4 Channel separation**: `computeHunger` does not read `group`, `fibre` or `protein`, and `computeBalance` does not read photos, time or estimates. (By construction; no test yet.)
