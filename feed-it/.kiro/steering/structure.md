---
inclusion: always
---

# Structure

```
feed-it/
  api/
    analyze.ts            Vercel Node function: same-origin check, image check, key check,
                          rate limits, model call, validation/clamping, offline fallback
  public/
    samples/              Bundled demo plates (breakfast, lunch, snack, dinner, latenight, dal .jpg)
    icon.svg, icon-192.png, icon-512.png, manifest.webmanifest
  scripts/
    cache-samples.mts     Re-runs the model on public/samples and writes src/data/sample-analyses.json
    hook-copy-guard.mjs   PreToolUse hook: blocks shame/streak/compensation copy in UI files
    hook-honesty-tests.mjs  Runs vitest after honesty/care logic edits; logs to docs/kiro-logs/hook-events.log
  src/
    main.tsx              Mounts <App/> inside <ErrorBoundary/>; imports tokens.css and app.css
    App.tsx               Shell: tab state (today, larder, history, settings), Review overlay,
                          FeedSheet, eat animation event, heal toast, reduced-motion flag
    copy.ts               Most user-facing strings (tone-linted, see tone.md, safety.md)
    styles/
      tokens.css          Design tokens (colors, radii, fonts, easing)
      app.css             All component and screen styles
    screens/
      Today.tsx           Morsel, mood line, offences list, daily fuel bar, balance meters, today's meals, care note
      Larder.tsx          The photo gallery, grouped by day; bite stages and "Unfed" tags
      History.tsx         7-day strip and past days with meals (History.css beside it)
      Settings.tsx        Hide numbers, daily fuel target, calmer motion, care preview,
                          remembered corrections (view only), sample day, erase everything
      Review.tsx          Photo, analysis, ItemEditor list, "Feed Morsel" / "Save changes", release, remove
      Onboarding.tsx      Three intro cards; "Show me with a sample day" or "Start with an empty log"
    components/
      Morsel.tsx          Creature SVG; props: mood, balance, chewing, mouthOpen, look, label
      BittenThumb.tsx     Thumbnail with SVG bite mask, stages 0-3, crumbs and "Eaten" label at 3
      FoodCrop.tsx        Circular crop of one item from the photo, cut by its bbox
      EatAnimation.tsx    Plate drops in, item crops arc into Morsel's mouth (max 8 items)
      ItemEditor.tsx      Editable FoodItem row: name, kcal, x0.5/x1/x1.5/x2 chips, details, remove
      FeedSheet.tsx       Bottom sheet: take photo, choose photo, bundled sample plates
      CareNote.tsx        Care note with links from CARE_LINKS; dismiss hides it for 7 days
      ErrorBoundary.tsx   Keeps data safe and offers a reload if a screen throws
    lib/
      store.tsx           React context over db.ts: photos, meals, settings, corrections, `now`,
                          derived `hunger`; all writes (logMeal, releasePhoto, deleteMeal, wipe, loadDemo...)
      db.ts               idb-keyval wrappers (store 'feed-it'/'kv'): photos, meals, settings, corrections, blobs
      hunger.ts           Pure: findOffences, computeHunger, moodFor, seenEstimate, looksUnderlogged
      balance.ts          Pure: computeBalance(items) -> Balance (veg, protein, fibre, variety, groups), nextCraving
      care.ts             Pure: CARE_LINKS, lowIntakeDays, shouldShowCare, plus fullnessWord and portionWord
      corrections.ts      Pure: normName, isMeaningfulEdit, toCorrection, applyCorrections
      analyze.ts          Client for /api/analyze (the only caller); local placeholder on failure
      image.ts            downscale, blobToDataURL, cachedObjectURL
      day.ts              dayKey, shiftDay, sumItems, dayTotals, mealKcal, labels and clock helpers, uid
      types.ts            Shared types (see below)
      balance.test.ts  care.test.ts  corrections.test.ts  hunger.test.ts
      honesty-estimate.test.ts  logic.test.ts     vitest, beside the modules
    data/
      samples.ts          SAMPLES, sampleAnalysis(key), buildDemo(now) sample day
      sample-analyses.json  Saved model analyses, one per sample key
```

There is no router, no `format.ts`, no `demo.ts`, no Capture screen and no Gallery component. Capture lives in `FeedSheet`, the gallery is the Larder screen, and the sample day is `buildDemo` in `samples.ts` seeded by `loadDemo()` in the store. There is no demo flag, separate demo store or demo clock: sample plates and the sample day are ordinary data in the one store.

## Shared types

The live file is the source of truth: #[[file:src/lib/types.ts]]

## Rules

- `hunger.ts`, `balance.ts`, `care.ts`, `corrections.ts` and `day.ts` contain no React and no IndexedDB. Time is passed in as `now`. Some functions default `now` to `Date.now()` for convenience (`computeHunger`, `shouldShowCare`, `dayKey`), and `toCorrection` stamps `updatedAt` with `Date.now()`. Tests always pass `now`.
- `corrections.ts` imports `UNDERLOG_RATIO` from `hunger.ts`; that is the only cross-import between the honesty modules. `balance.ts` and `hunger.ts` never import each other.
- `db.ts` is the only module that imports `idb-keyval`.
- `analyze.ts` (client) is the only module that calls `/api/analyze`.
- Screens and components read data through `useStore()` and `usePhotoURL()` from `store.tsx`. `App.tsx` and `Review.tsx` also call `getBlob` from `db.ts` to fetch photo blobs.
- Strings live in `copy.ts`, with exceptions: sample titles in `samples.ts`, and some short labels still inline in screens (Larder, Review, History, Settings, Onboarding). New strings go in `copy.ts`.
- There is no single number formatter. Screens branch on `settings.hideNumbers` and use `fullnessWord` / `portionWord` from `care.ts` for the words.
- Tests live beside the module as `*.test.ts`. There is no `copy.test.ts` and no `api/` test.
