---
inclusion: always
---

# Structure

```
body-signal-kit/
  .kiro/
    steering/            always: product, tech, structure
                         fileMatch: signal-processing, health-copy, found-footage-ui
                         manual: privacy-audit
    specs/               signal-engine, second-heartbeat, night-watch, demo-modes
    hooks/               *.json hook files (v1 schema)
    agents/              signal-engineer.json, demo-walker.json (Kiro CLI custom agents)
    settings/mcp.json    playwright MCP server
  package.json           npm workspaces: engine, examples/*, apps/*
  engine/                @bsk/engine
    src/
      index.ts           the only public import path
      capture/           types.ts, camera.ts, mic.ts         (browser APIs)
      signal/            filters.ts, resample.ts, fft.ts, peaks.ts, events.ts, pulse.ts, random.ts  (pure)
      audio/             features.ts, ring.ts                 (pure)
      demo/              ppg.ts, night.ts                     (pure, seeded)
      runtime/           app.ts (defineApp, startSession), recorder.ts, wakelock.ts
      storage/           local.ts (IndexedDB, memory fallback)
    test/                filters, peaks-events, pulse, audio, app (*.test.ts)
  examples/
    clap-counter/        the third app
      main.ts            the 30-line app definition and pipeline
      clap-source.ts     ClapSynth, clapSource (seeded demo claps)
      index.html         count page, ?demo=1
      clap.test.ts       fixture tests
      package.json  tsconfig.json
  apps/
    second-heartbeat/
      index.html  vite.config.ts  tsconfig.json  vercel.json  public/
      src/
        main.tsx         mounts <App/>
        app.tsx          screens: intro, measure, session, result, history, about
        definition.ts    defineApp({ id: 'second-heartbeat', sensor: 'camera', ... })
        session.ts       phase machine: baseline 20 s, paced 120 s, after 20 s
        phantom.ts       PhantomPacer: target bpm, sync scoring, step-down
        breath.ts        breathing guide timing, 4 s in, 6 s out
        copy.ts          every user-facing string
        components/      PulseTrace, PhantomTrace, BreathRing, QualityBadge, BeforeAfterCard
    night-watch/
      (same top-level files)
      src/
        main.tsx  app.tsx  copy.ts
        definition.ts    defineApp({ id: 'night-watch', sensor: 'mic', wakeLock: true, ... })
        detectors.ts     SnoreDetector, PauseDetector
        clips.ts         clip cutting from AudioRing, clip budget
        report.ts        buildMorningReport()
        stopbang.ts      STOP-Bang scoring (see the night-watch spec for licensing)
        components/      Viewfinder, Timeline, TapeLog, ClipPlayer, MorningReport, DoctorSummary, StopBangForm
  README.md  KIRO.md  SUBMISSION.md  VIDEO_SCRIPT.md
```

## Placement rules

- If both apps could use it, it goes in `engine/src`. If it names a body signal or a product idea ("pulse session", "snore", "phantom"), it goes in the app. `PulseEstimator` is the exception: it is a general optical pulse estimator and lives in the engine.
- Every user-facing string lives in the app's `src/copy.ts`. Components import from it, so each app's health copy sits in one file that the `health-copy` hooks check.
- Pure app logic (session phases, phantom, detectors, report, STOP-Bang scoring) has tests next to it as `*.test.ts`.

## Naming

- Engine files are kebab-case or single words. Preact components are PascalCase.
- Time in seconds is a plain `t` or ends in `S` only when a unit could be confused. Frequencies end in `Hz` when not obvious. See `signal-processing.md`.
- Event kinds are lower-case string literals: `'snore'`, `'possible-pause'`, `'sync'`.
