# Design: Meal capture and analysis

## Overview

The client owns all data. The only server is a stateless Vercel Node function that turns one downscaled image into JSON items. Everything else (storage, totals, history) runs in the browser against IndexedDB.

## Architecture

```
Capture.tsx ── file input ──► lib/image.ts (decode, cap 2048, re-encode)
     │                              │
     ▼                              ▼
lib/db.ts  putPhoto(Photo) ◄────────┘
     │
     ▼
Review.tsx ── lib/image.ts downscale(768) ──► lib/analyze.ts ── POST /api/analyze ──► api/analyze.ts
     │                                            ▲   (25 s abort, local fallback)        │
     │                                            └──────────── AnalyzeResponse ◄─────────┘
     ▼                                                                    │
ItemEditor[] ── "Feed it" ──► db.putMeal(Meal), db.linkPhoto           rate limit (8/min/IP)
     │                                                                  daily cap (per instance)
     ▼                                                                  Foundry gpt-5-mini (20 s)
Today.tsx ── EatAnimation ── Morsel                                     validate + clamp
                                                                         fallback on any failure
```

## Data model (`src/lib/types.ts`)

```ts
export type DayKey = string; // local "YYYY-MM-DD"

export type FoodGroup = "veg" | "fruit" | "protein" | "grain" | "dairy" | "treat" | "drink" | "fat" | "other";

export interface FoodItem {
  id: string;
  name: string;
  portion: string;            // "1 bowl", "2 slices"
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre: number;              // grams
  group: FoodGroup;
  confidence: number;         // 0-1, per item, shown in the UI
  bbox: [number, number, number, number] | null; // x, y, w, h, normalized 0-1
  remembered?: boolean;       // set when a stored correction was applied (corrections-memory)
  modelName?: string;         // the model's original name, kept for correction keys
}

export interface AnalyzeResponse {
  items: Omit<FoodItem, "id">[];
  confidence: number;         // 0-1
  source: "model" | "fallback" | "sample";
  reason?: "no-key" | "cap" | "rate" | "model-error" | "bad-image" | "timeout" | "offline";
}

export interface Photo {
  id: string;
  blob: Blob;                 // re-encoded JPEG, long edge ≤ 2048
  width: number;
  height: number;
  takenAt: number;            // epoch ms when stored
  dayKey: DayKey;
  analysis: AnalyzeResponse | null;
  modelKcal: number | null;   // sum of analysis item kcal, frozen at analysis time
  mealId: string | null;      // null = not yet logged
  sampleId?: string;          // set in demo mode
}

export interface Meal {
  id: string;
  dayKey: DayKey;
  loggedAt: number;
  photoId: string | null;
  items: FoodItem[];          // as edited by the user
  modelItems: FoodItem[] | null;
  modelKcal: number | null;   // copied from Photo at log time
}

export interface Settings {
  fuelMin: number;            // default 1800
  fuelMax: number;            // default 2400
  hideNumbers: boolean;
  demoMode: boolean;
  careDismissedAt: number | null;
}
```

`HungerState` is defined in the `morsel-honesty-hunger` spec.

## Storage (`src/lib/db.ts`)

idb-keyval with one custom store per kind (`createStore("feed-it", "photos")`, etc.) or key prefixes in one store: `photo:<id>`, `meal:<id>`, `settings`. Demo mode uses a separate store name (`feed-it-demo`) so demo data never mixes with real data. Exposed API:

```ts
putPhoto, getPhoto, listPhotosByDay(dayKey), updatePhoto(id, patch)
putMeal, getMeal, deleteMeal, listMealsByDay(dayKey), listDayTotals(): Record<DayKey, number>
getSettings, putSettings
```

Object URLs for thumbnails are created in components and revoked on unmount.

## Server: `api/analyze.ts`

1. Method must be POST, else 405.
2. Parse body `{ image: string }`. Check size ≤ 1.5 MB and data URL prefix `data:image/(jpeg|png|webp);base64,`. Else 400 `bad-image`.
3. Rate limit: `Map<ip, number[]>` sliding window, 8 per 60 s. Over → fallback `rate`.
4. Daily cap: module-level `{ day, count }`, reset when UTC day changes. At cap → fallback `cap`.
5. Missing `AZURE_FOUNDRY_KEY` or endpoint → fallback `no-key`.
6. Call `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=...` with system prompt (JSON schema, normalized bbox, realistic portions, no commentary) and an `image_url` content part. `AbortController` at 20 s.
7. Parse and validate: items array (max 12), each field coerced and clamped (kcal ≤ 5000, fibre ≤ 100), `group` checked against the enum (else `other`), item confidence clamped 0-1 (default: overall), bbox clamped and set null if `w*h < 0.001`. Overall confidence clamped 0-1.
8. Any exception → fallback `model-error`.
9. Log one line: `{ status, source, reason, ms, n }`.

Fallback:

```ts
function fallback(reason): AnalyzeResponse {
  return { source: "fallback", reason, confidence: 0,
    items: [{ name: "Something tasty", portion: "1 plate", kcal: 400, protein_g: 15, carbs_g: 45, fat_g: 15,
      fibre: 4, group: "other", confidence: 0, bbox: null }] };
}
```

## Client: `src/lib/analyze.ts`

`analyzePhoto(blob, { signal, demo }): Promise<AnalyzeResponse>`. Downscales via `image.ts`, POSTs, aborts at 25 s. On network failure or non-JSON returns the same fallback shape locally with `reason: "offline" | "timeout"`. In demo mode it returns the cached sample analysis and never calls the network (see `demo-mode`).

## Sequence: snap to logged

1. Capture: file chosen → `image.normalize(file)` → `db.putPhoto({ mealId: null, analysis: null })` → go to Review(photoId).
2. Review mounts → `analyzePhoto` → `db.updatePhoto(id, { analysis, modelKcal })` (raw model values) → `applyCorrections(items, corrections, modelKcalPerItem)` → render bbox overlays + ItemEditor list with group, confidence label, and remembered badges.
3. User edits → local state only.
4. "Feed it" → `db.putMeal` → `db.updatePhoto(id, { mealId })` → `db.putCorrections(diffCorrections(modelItems, items))` → navigate Today with `justLogged: mealId` → EatAnimation.

## Error handling

| Failure | Behavior |
|---|---|
| Undecodable file | Stay on Capture, show `copy.capture.badFile`, store nothing |
| Offline / timeout | Local fallback, Review shows `copy.review.fallback`, items editable |
| 400 bad-image | Same as fallback with a hint to try another photo |
| IndexedDB quota error | Show `copy.errors.storageFull` with link to Settings → clear old photos |
| Analysis cancelled | Photo stays stored and unlogged (it counts toward the honesty grace period like any unlogged photo) |

## Testing strategy

- `api/analyze.test.ts` (vitest, fetch mocked): rate limit trips at the 9th call in 60 s; cap returns fallback without calling fetch; missing key returns `no-key`; malformed model JSON returns `model-error`; bbox clamping and null-ing; unknown group → `other`; missing item confidence → overall; fibre clamp; no `console.log` call includes the key or the data URL (spy on console).
- `src/lib/image.test.ts`: dimension math for downscale (pure helper `fitWithin(w, h, max)`).
- `src/lib/day.test.ts`: `dayKey` across midnight and DST in a fixed TZ.
- Totals: `sumKcal(items)` and `dayTotals(meals)` unit tests.
- Manual / Playwright: capture with a sample file on a 390 px viewport, edit an item, log, see total update.

## Correctness properties

- **P1 Privacy**: the only network request containing image bytes is `/api/analyze`, and its image is ≤ 768 px.
- **P2 Never dead-ends**: for every server failure mode, the client receives a parseable `AnalyzeResponse` with ≥ 1 editable item.
- **P3 Estimate preserved**: for any analysis and any sequence of edits or applied corrections, `Meal.modelKcal` equals the sum of the raw model kcal.
- **P5 Valid items**: for any model JSON, every returned item has a `group` in the enum, `0 ≤ confidence ≤ 1`, `fibre ≥ 0`, and a bbox inside the unit square or null.
- **P4 Neutral totals**: the color and copy of the total marker do not depend on whether the total is below, inside, or above the fuel range beyond neutral position text.
