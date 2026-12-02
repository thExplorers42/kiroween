# Design: Meal capture and analysis

## Overview

The client owns all data. The only server is a stateless Vercel Node function that turns one downscaled image into JSON items. Storage, totals and history run in the browser against IndexedDB, through a React context in `store.tsx`.

## Architecture

```
FeedSheet ── file input ──► store.addPhotoFromFile ── image.downscale(1280, 0.85) ── db.putBlob + photos
     │                                                      │
     ▼                                                      ▼
Review ── getBlob ──► analyze.analyzePhoto ── downscale(768, 0.78) ── POST /api/analyze ──► api/analyze.ts
     │                       ▲  (placeholders on any failure)                    │
     │                       └────────────── Analysis ◄──────────────────────────┘ 405/403/400/limits/model → JSON
     ▼
ItemEditor[] ── "Feed Morsel" ──► store.logMeal ──► meals, photo.mealId, corrections
     │
     ▼
Today ── EatAnimation ── Morsel
```

## Data model

Live types: `src/lib/types.ts`.

```ts
type FoodGroup = 'veg' | 'fruit' | 'protein' | 'grain' | 'dairy' | 'treat' | 'drink' | 'fat' | 'other'
interface FoodItem { id; name; portion; grams; kcal; protein; carbs; fat; fibre; group; confidence; bbox: BBox | null;
                     seenKcal?; seenAs?; remembered?: true | 'name-only'; edited? }
interface Analysis { source: 'model' | 'offline' | 'sample'; items: FoodItem[]; estimateKcal: number; note?: string }
interface Photo { id; takenAt; day; src?; aspect; analysis?; mealId?; released? }
interface Meal { id; photoId?; loggedAt; eatenAt?; day; label; items; estimateKcal? }
interface Settings { targetKcal; hideNumbers; careDismissedUntil?; onboarded; reducedMotion }
```

The server response also carries `reason` on offline results. The original model items are not stored on the Meal; Review keeps them in a ref for corrections, and `estimateKcal` keeps the honesty reference.

## Storage (`src/lib/db.ts`)

One idb-keyval store (`feed-it`, `kv`) with keys `photos`, `meals`, `settings`, `corrections` (each a whole array or record) and `blob:<photoId>` (the JPEG). `loadAll` reads the four collections, merges settings over defaults, and returns empty data if the read fails. `save(key, value)` writes one collection and refuses to write if the first read failed, so a failed read never overwrites stored data. `putBlob`, `getBlob` and `delBlob` handle photo blobs. Object URLs are cached by `cachedObjectURL`.

## Server: `api/analyze.ts`

See `steering/tech.md` for the full order of checks. In short: 405 for non-POST; 403 without a same-origin `Origin`; 400 for a bad `image`; offline fallback (HTTP 200) for no key, `daily-cap`, `ip-day`, `ip-minute` and `model-error`; otherwise a validated `{ source: 'model', items, estimateKcal, note }`. The model call uses a 25 s `AbortController`, `reasoning_effort: 'low'` and `response_format: json_object`. At most 8 items are kept. The only log line is the failure class.

## Client: `src/lib/analyze.ts`

`analyzePhoto(blob, signal?)` downscales via `image.ts`, POSTs, and returns the server's Analysis with fresh item ids and `seenAs` set to each name. On any failure other than an abort it returns `placeholderAnalysis(...)`: `source: 'offline'`, `estimateKcal: 0`, two editable items. There is no client timeout. Sample photos already carry an analysis and never reach this function.

## Sequence: snap to logged

1. FeedSheet: file chosen → `addPhotoFromFile` → JPEG Blob ≤ 1280 px stored, Photo added with no `mealId` → Review opens.
2. Review mounts → `analyzePhoto` → `store.setAnalysis(photoId, analysis)` → `seenKcal` set on model and sample items → `applyCorrections` → item rows.
3. The user edits; chips scale kcal, macros and `seenKcal`; typed kcal changes only `kcal`.
4. "Feed Morsel" → `logMeal({ items, original, estimateKcal: seenEstimate(items) })` → Meal saved, `photo.mealId` set, corrections stored → Today with a feeding event → EatAnimation.

## Error handling

| Failure | Behavior |
|---|---|
| Undecodable file | The sheet stays open and shows `copy.errors.photoRead`; nothing is stored |
| Offline / network error / non-OK reply | `analyzePhoto` returns placeholders; Review labels them "Placeholders: please edit" |
| 403 / 400 from the server | Same as above (the client treats any non-OK reply as a failure) |
| IndexedDB unreadable | Warning banner; `save` refuses to write |
| Review closed during analysis | Request aborted; the photo stays stored and unlogged and counts toward the grace period |

## Testing strategy

Covered by tests: `sumItems`, `dayTotals`, corrections, the honesty estimate (`honesty-estimate.test.ts`, which also exercises `scaleItem`). Not covered: `api/analyze.ts` (no `api/` tests), `image.ts` (needs a canvas), `day.ts` helpers beyond what `logic.test.ts` touches, `store.tsx`, and every screen.

## Correctness properties

- **P1 Privacy**: the only network request containing image bytes is `/api/analyze`, and its image is at most 768 px.
- **P2 Never dead-ends**: for every server or network failure, Review receives an Analysis with at least one editable item.
- **P3 Estimate follows declarations**: `Meal.estimateKcal` equals the sum of `seenKcal` over the logged items, so chips and removals lower it and typed kcal does not.
- **P4 Valid items**: for any model JSON, every returned item has a `group` in the enum, `0 ≤ confidence ≤ 1`, `fibre ≥ 0`, and a bbox inside the unit square or null.
- **P5 Neutral totals**: the color and copy of the daily bar do not depend on whether the total is below or above the target.
