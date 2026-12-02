---
inclusion: always
---

# Structure

```
feed-it/
  api/
    analyze.ts            Vercel Node function: rate limit, cap, model call, validation, fallback
  public/
    samples/              Bundled demo meal photos (JPEG, ~768px)
  src/
    App.tsx               Screen routing (state-based, no router lib), settings context, demo flag
    main.tsx
    copy.ts               Every user-facing string. Tone-linted (see tone.md, safety.md)
    styles/
      tokens.css          Design tokens (colors, type, spacing, radii, motion durations)
      app.css
    screens/
      Today.tsx           Morsel, fuel range, today's meals, gallery, care note
      Capture.tsx         Camera/file input, demo sample picker
      Review.tsx          Photo with bbox overlays, ItemEditor list, "Feed it"
      History.tsx         Past days, totals, thumbnails
      Settings.tsx        Fuel range, hide numbers, demo mode, clear data
    components/
      Morsel.tsx          Creature SVG + states (idle, peckish, hungry 1-3, eating, spitting)
      Gallery.tsx         Today's photos grid, renders BittenThumb
      BittenThumb.tsx     Thumbnail with SVG bite mask, stages 0-3, crumbs at 3
      ItemEditor.tsx      Editable FoodItem row
      EatAnimation.tsx    bbox crops flying into Morsel's mouth
      CareNote.tsx        Dismissable care note with resource link
    lib/
      db.ts               idb-keyval wrappers: photos, meals, settings, dismissals
      hunger.ts           Pure: computeHunger(photos, meals, now) -> HungerState
      care.ts             Pure: shouldShowCareNote(dayTotals, dismissedAt, now)
      analyze.ts          Client for /api/analyze with timeout and local fallback
      image.ts            Downscale, re-encode, bbox crop to circle
      day.ts              dayKey(), lastNLoggedDays(), grace-period helpers
      balance.ts          Pure: computeBalance(todayMeals) -> MorselAppearance (traits from groups, fibre, protein)
      corrections.ts      Pure: normalizeName(), applyCorrections(), diffCorrections(); persistence via db.ts
      format.ts           formatKcal/formatGrams (null when numbers hidden), fullnessFor()
      demo.ts             Demo clock offset, sample seeding, demo store switch
      types.ts            Photo, Meal, FoodItem, Settings, HungerState, AnalyzeResponse
      *.test.ts           vitest, next to the module
    data/
      samples.ts          Demo sample metadata + cached AnalyzeResponse per sample
```

Kiro config lives in `.kiro/`: `steering/`, `specs/<feature>/`, `hooks/*.json`, `agents/morsel-keeper.json`, `settings/mcp.json`.

## Shared types

Live data model: #[[file:src/lib/types.ts]]

## Rules

- `src/lib/hunger.ts`, `balance.ts`, `care.ts`, `day.ts`, `format.ts`, `corrections.ts` are pure: no React, no IndexedDB, no `Date.now()` inside. Inputs in, value out.
- `db.ts` is the only module that imports `idb-keyval` (corrections get their own store through it).
- `analyze.ts` (client) is the only module that calls `/api/analyze`.
- Components get data via props or a small hook in the screen; components do not read IndexedDB.
- Strings come from `copy.ts`. Numbers are formatted through one helper that respects the hide-numbers setting.
- Tests live beside the module as `*.test.ts`.
