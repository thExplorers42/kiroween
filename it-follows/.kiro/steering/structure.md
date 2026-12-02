---
inclusion: always
---

# Project structure

```
src/
  main.tsx                 React entry
  App.tsx                  App shell: mode, clock, screens, overlays
  index.css                Design tokens (CSS custom properties) and base styles
  data/
    edinburgh-routes.json  8 committed demo routes (OSRM foot profile)
  lib/                     Pure logic. No React. Browser APIs only in store.ts (localStorage), steps.ts (DeviceMotion), mapStyle.ts (style fetch, tile queries) and the impure edges of tier.ts (localStorage, matchMedia)
    types.ts               Pt, Walk, Stall, Settings, AppData, DEFAULT_SETTINGS
    geo.ts                 haversine, pathLength, bearing
    follower.ts            buildTrail, userDistanceAt, simulate, pointAt, sliceTrail, shakeOffFor
    stats.ts               lastDays, streak, restBank, whenPhrase, agoPhrase, walkTitle, formatters
    demo.ts                ROUTES, traceFor, seedDemo, DEMO_LIVE_ROUTE
    store.ts               load, save, wipe, emptyData, loadMode, saveMode
    steps.ts               StepDetector (DeviceMotion peak detection), requestMotion
    tier.ts                HauntTier (full, calm, off): resolveTier, effectiveCalm, motionOff, stored in itfollows:tier
    approach.ts            approachSector, approachText, sectorAnchor: which side It is coming from
    ladder.ts              echoStrength (36 to 12 h), vignetteVisible and vignetteOpacity (under 12 h)
    copy.ts                whereLine, etaLine: the personal lead sentences, with calm variants
    mapStyle.ts            loadStyle (night palette over OpenFreeMap dark), streetNear
    tape.ts                (planned) weekly tape frames and per-day lead series
    __tests__/
      follower.test.ts               example tests (exists)
      follower.property.test.ts      (planned) fast-check invariants
  hooks/
    useRecorder.ts         geolocation + steps + wake lock lifecycle, simulated demo walk
  components/
    MapView.tsx            MapLibre map, routes and covered layers, It and you markers
    Today.tsx              lead card: distance, place, ETA, heartbeat, map focus chips
    Heartbeat.tsx          proximity meter (proximity, bpmFor), Web Audio thump
    Glimpse.tsx            found-footage map view at Its position
    HauntControl.tsx       the Haunt .seg radio group
    EdgeVignette.tsx       lamps out on the map edge, plus its sr-only sentence
    Noise.tsx              VHS noise canvas
    Caught.tsx             caught overlay
    Recording.tsx          live recording UI
    Walks.tsx              history and walk list
    SettingsView.tsx       settings, export, import, delete
    DemoControls.tsx       (planned) time skip, simulated walk, reset
    Tape.tsx               (planned) weekly tape recap
.kiro/
  steering/                always-on and fileMatch guidance
  specs/                   follower-engine, walk-recording, demo-and-haunting, weekly-tape
  hooks/                   agent hooks (*.json, v1 schema)
  agents/                  Kiro CLI custom agent
  settings/mcp.json        Playwright MCP for walking the deployed app
```

## Conventions

- Logic that can be pure lives in `src/lib` and gets a test. Components stay thin: they read derived state and call lib functions.
- One component per file, PascalCase file names. Hooks start with `use`.
- Named exports. No default exports except `App`.
- Import types with `import type`.
- Never mutate `AppData` in place inside React state; produce a new object and pass it to `save`.
- New fields on `AppData` or `Settings` must be optional-safe: `load()` merges `DEFAULT_SETTINGS` over stored settings, so add defaults there.
- Files marked (planned) do not exist yet. Check before importing.
