# Design: Demo mode

## Overview

Demo mode is not a switch. Samples and the sample day are ordinary Photos and Meals in the one `feed-it` IndexedDB store, tagged by a `src` that starts with `/samples/`. Every other code path (Review, eat animation, hunger, bites, healing) runs unchanged, so the demo shows the real product.

## Architecture

```
Onboarding / Settings ── loadDemo() ──► store.tsx ── buildDemo(now) (src/data/samples.ts)
                                          drops old sample photos and their meals,
                                          adds the sample day, sets settings.onboarded

FeedSheet ── pick sample ──► addSamplePhoto(src, sampleAnalysis(key)) ──► Review(photoId)
Review ── photo.analysis present ──► ready(a)   (no fetch, no delay)
```

## Data model

```ts
// src/data/samples.ts
export interface Sample { key: string; title: string; src: string; analysis: Analysis }
export const SAMPLES: Sample[]                      // keys in TITLES that have an analysis
export function sampleAnalysis(key: string): Analysis   // source 'sample'; fresh ids, seenAs and seenKcal set
export function buildDemo(now?: number): { photos: Photo[]; meals: Meal[] }
```

`Photo.src` holds the bundled URL; `Photo.analysis` holds the saved analysis. There is no `sampleId`, no `demoMode` setting and no `DemoState`.

Sample analyses are produced by `scripts/cache-samples.mts`, which runs `analyzeImage` from `api/analyze.ts` on each photo and writes `src/data/sample-analyses.json` with `source: 'sample'`. The `add-sample-plate` skill describes how to add one.

## Sample day

`buildDemo(now)` creates, with `aspect: 1`:

- day −3: dal 13:10, snack 16:40 (logged)
- day −2: breakfast 08:05, dinner 19:45 (logged)
- day −1: lunch 12:50, dal 20:15 (logged)
- now − 7.5 h: breakfast (logged, label "Breakfast"); now − 5.5 h: lunch (logged, label "Lunch")
- now − 4.2 h: latenight (not logged)

Logged meals use the sample's items and `estimateKcal`, and are logged 4 minutes after the photo. At load time the unlogged plate has been waiting 4.2 hours, so Morsel is `ravenous` (one offence, more than 3 hours old) and nibbles the two newest other photos.

## Sequence: judge tries it

1. Opens the app; onboarding shows. Taps "Skip to a sample day".
2. Today shows a hungry Morsel and "It noticed a plate". The Larder shows bitten thumbnails.
3. Taps the offence → Review with the saved analysis → "Feed Morsel": bites heal, Morsel spits, then eats the crops.
4. Taps "Feed" → picks another sample → Review → feeds it.
5. "Erase everything" in Settings clears all data.

## Error handling

- A sample whose analysis is missing from the JSON is left out of `SAMPLES` (filtered by key), so it never shows.
- `loadDemo` keeps the user's real photos and their meals; only sample photos and their meals are replaced.
- A broken image file shows the neutral thumbnail rectangle. There is no preload or onError handling.
- If IndexedDB is unavailable, `storageOk` is false and a banner warns that logs may not survive a refresh.

## Testing strategy

There are no tests for `samples.ts`, `buildDemo` or the sample flow yet. The `add-sample-plate` skill has a read-only script that checks bbox bounds and kcal sums, and `verify-production` walks the flow in a browser.

## Correctness properties

- **D1 Real data survives**: `loadDemo` never removes a photo without a `/samples/` `src`, or its meal.
- **D2 No model calls for samples**: a Photo that already has an `analysis` is never sent to `/api/analyze`.
- **D3 Same logic**: hunger and care for sample data are the same pure functions with the real clock.
- **D4 Care stays off by default**: the sample day has no low-intake days, so `shouldShowCare` is false.
