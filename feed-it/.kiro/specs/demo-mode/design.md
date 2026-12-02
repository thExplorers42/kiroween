# Design: Demo mode

## Overview

Demo mode is a thin switch, not a separate app. It changes three things: which IndexedDB store `db.ts` uses, where `analyze.ts` gets results for sample photos, and the `now` value the screens pass into pure logic. Every other code path (Review, eat animation, hunger, bites, healing) runs unchanged, so the demo shows the real product.

## Architecture

```
App.tsx ── reads ?demo=1 / Settings.demoMode ──► lib/demo.ts
                                                  ├─ setDbMode("demo")  → db.ts uses store "feed-it-demo"
                                                  ├─ clockOffsetMs       → useNow() = Date.now() + offset
                                                  └─ reset()             → clear demo store + offset

Capture.tsx ── demo on ──► SampleGrid (src/data/samples.ts) ── pick ──► fetch(/samples/x.jpg) → Blob
                                                                          → db.putPhoto({ sampleId })
Review.tsx ── analyzePhoto(photo) ──► photo.sampleId ? cached (700 ms) : POST /api/analyze
```

## Data model

```ts
// src/data/samples.ts
export interface SampleMeal {
  id: string;                  // "breakfast-toast"
  title: string;               // from copy.ts key
  src: string;                 // "/samples/breakfast-toast.jpg"
  width: number;
  height: number;
  analysis: AnalyzeResponse;   // source: "sample", confidence ≈ 0.8, bboxes hand-checked
}
export const SAMPLES: SampleMeal[];

// src/lib/demo.ts
export interface DemoState {
  on: boolean;
  clockOffsetMs: number;       // persisted in the demo store, not in real settings
}
export function demoNow(state: DemoState, realNow: number): number;
```

`Photo.sampleId` (optional) links a stored demo Photo to its sample. `Settings.demoMode` persists the toggle in the real settings store.

Sample analyses are generated once by running the real `api/analyze.ts` against each sample image, then hand-corrected (names, portions, bboxes) and pasted into `samples.ts`.

## Sequence: judge tries it

1. Opens `/?demo=1`. `App` sets demo on, `setDbMode("demo")`, badge shows.
2. Taps capture → sees the sample grid → taps "Lunch plate".
3. Blob fetched from `/samples/lunch-plate.jpg`, stored as Photo with `sampleId`, Review opens.
4. 700 ms "divining" state → cached items with bbox overlays → "Feed it" → Morsel eats the crops.
5. Picks "Snack", cancels Review. Taps "Skip ahead 1 hour". Hunger recomputes with `now + 1h` → skipped photo → bite stage 1, Morsel `hungry1`.
6. Taps bitten thumb → "Log it" → feeds it → spit-back heal.
7. "Reset demo" clears everything.

## Error handling

- Sample fetch fails → sample removed from the grid (`onError` on preload `<img>`), toast from `copy.demo.sampleMissing`.
- IndexedDB unavailable (private mode in some browsers) → demo store falls back to an in-memory Map for the session; real mode shows a storage error instead.
- `?demo=1` with real data present → real data untouched, demo store used.

## Testing strategy

- `src/lib/demo.test.ts`: `demoNow` adds offset; reset sets offset 0.
- `src/data/samples.test.ts`: every sample has ≥ 1 item, every item has a valid `group` and confidence 0-1, the samples together cover all core groups, all bboxes within 0-1 with `x + w ≤ 1` and `y + h ≤ 1`, `source === "sample"`, kcal > 0, file exists in `public/samples/` (fs check).
- `src/lib/analyze.test.ts`: a Photo with `sampleId` never calls `fetch` (spy).
- Playwright at 390 px on the production URL with `?demo=1`: pick sample, feed it, see the live region "Morsel ate", skip ahead, see a bite, heal it, reset. Assert no request to `/api/analyze` during sample-only flow.

## Correctness properties

- **D1 Isolation**: no write in demo mode touches the real store, and turning demo off shows exactly the real data from before.
- **D2 No model calls for samples**: analyzing a Photo with `sampleId` never hits the network.
- **D3 Same logic**: hunger and care in demo mode are the same pure functions with only `now` shifted.
- **D4 Care stays off by default**: a fresh demo has no logged history, so `shouldShowCareNote` is false.
