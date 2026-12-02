# Design Document

## Overview

The clap counter is a third app on `@bsk/engine`. It exists to show that a new app is mostly configuration. `main.ts` is one `defineApp` call whose pipeline is built from three existing engine classes. The only new code besides that is a seeded synthetic source for demo mode and a tiny HTML page.

Files in `examples/clap-counter/`:

| File | Purpose | Size target |
| --- | --- | --- |
| `main.ts` | `clapApp` definition and `ClapOut` type | at most 40 lines |
| `clap-source.ts` | `ClapSynth`, `DEFAULT_CLAP_SCRIPT`, `clapSource()` | about 60 lines |
| `index.html` | count, Start and Demo buttons, inline module script | about 30 lines |
| `clap.test.ts` | vitest fixture tests | no limit |

The synthetic source lives in the example, not in `engine/src/demo/` (resolved decision 1 in the requirements). `main.ts` imports only from `'@bsk/engine'` and `./clap-source`.

## Architecture

```mermaid
sequenceDiagram
    participant UI as index.html
    participant RT as startSession (engine)
    participant Src as Clap_Source or micSource
    participant Pipe as Clap_Pipeline
    participant FX as FeatureExtractor
    participant Fl as RollingPercentile (floor)
    participant Det as EventDetector
    participant Rec as SessionRecorder

    UI->>RT: startSession(clapApp, mode, undefined, { onOutput })
    RT->>Pipe: app.pipeline(ctx)
    RT->>Src: app.live() or app.demo()
    RT->>Src: start(push)
    loop every 800-sample block (0.1 s)
        Src->>Pipe: push(AudioBlock)
        Pipe->>FX: push(t, samples)
        FX-->>Pipe: db, centroid
        Pipe->>Fl: read value and length (before this hop)
        Pipe->>Fl: push(db)
        Note over Pipe: score = excess dB if warm and db finite, else 0
        Pipe->>Det: push(t, score, { centroid })
        Note over Det: reducer keeps the highest finite centroid of the event
        alt event closed within 0 to 0.15 s
            Det-->>Pipe: DetectedEvent with meta = max centroid
            Note over Pipe: count only if meta is above 1500 Hz
            Pipe->>Rec: event(start, 'clap', { peakDb })
            Pipe->>UI: ctx.emit({ claps, t })
        else nothing closed
            Det-->>Pipe: null
        end
    end
    UI->>RT: session.stop()
    RT->>Src: stop()
    RT->>Pipe: finish()
    Pipe->>Det: flush()
    Pipe->>Rec: summary.claps = total
    RT-->>UI: SessionRecord
```

## Components and interfaces

### `main.ts`

```ts
export interface ClapOut { claps: number; t: number }
export type ClapSummary = { claps: number };
export const clapApp = defineApp<AudioBlock, ClapOut, ClapSummary>({ ... });
```

Fields: `id: 'clap-counter'`, `name: 'Clap counter'`, `sensor: 'mic'`, `live: () => micSource({ sampleRate: 8000, blockSize: 800 })`, `demo: () => clapSource()`, no `wakeLock`.

Pipeline, per pushed block `b`:

1. `f = fx.push(b.t, b.samples)` with `new FeatureExtractor(8000, 1024)`.
2. `excess = f.db - floor.value`, read before the hop is added. `floor` is `new RollingPercentile(600, 0.1)`.
3. `ready = floor.length >= 20 && Number.isFinite(excess)`, with `floor.length` read before the push.
4. `floor.push(f.db)`.
5. `score = ready ? excess : 0`, then `det.push(b.t, score, { centroid: f.centroid })` with `new EventDetector<number>({ on: 15, off: 10, minDuration: 0, maxDuration: 0.15, bridge: 0 }, reduce)`. The reducer is `(acc, frame) => Math.max(acc ?? -Infinity, Number.isFinite(c) ? c : -Infinity)` where `c` is `frame.centroid`.
6. If an event returns and `e.meta > 1500`, `claps++`, `recorder.summary.claps = claps`, `recorder.event(e.start, 'clap', { peakDb: e.peak })`, `emit({ claps, t: e.start })`.

`EventDetector` calls the reducer for the hop that opens an event and for every later hop with a score at or above `off`, so `e.meta` is the highest centroid from the first loud hop to the last. The reducer's `acc` is `undefined` on the opening call. `finish()` runs the same count step, including the `meta > 1500` check, on `det.flush()`. The summary starts at `{ claps: 0 }`.

### Why these numbers

- `on` 15 dB is the user's stated rise above the floor. `off` 10 dB adds hysteresis so a clap whose second hop decays does not split into two events.
- The shortest `EventDetector` span is 0 s (one loud hop). Two loud hops give 0.1 s. Three give 0.2 s. `maxDuration` 0.15 s therefore accepts 1 or 2 loud hops and rejects 3 or more. This is the honest meaning of "under 150 ms" at a 100 ms hop.
- An event is counted only when its highest hop centroid is above 1500 Hz. Snoring is low and buzzy (centroid well below 1500 Hz), so it never counts, even when its onset is more than 15 dB above the floor. Using the highest centroid across the event, not the first hop's, handles a clap that straddles a hop edge: the windowed centroid of the edge hop can be low, but the next hop carries the full transient.
- Warm-up of 20 hops (2 s) avoids a floor made of 1 or 2 samples. The 10th percentile floor ignores claps, which occupy under 5 percent of hops in any realistic session.

### `clap-source.ts`

```ts
export interface ClapScript { claps: number[]; duration: number }
export const DEFAULT_CLAP_SCRIPT: ClapScript = {
  claps: [3.04, 5.55, 8.06, 10.52, 13.03], duration: 15,
};
export class ClapSynth {
  readonly sampleRate = 8000;
  readonly truth: number[];            // scripted clap times, s
  constructor(script?: ClapScript, opts?: { seed?: number });
  get done(): boolean;
  next(count: number): Float32Array;   // chunk-independent
}
export function clapSource(opts?: {
  script?: ClapScript; seed?: number; speed?: number; onEnd?: () => void;
}): FrameSource<AudioBlock> & { synth: ClapSynth };
```

Synthesis, per sample `n` at `t = n / 8000`:

- `rand = mulberry32(seed ?? 2026)`. Each sample draws exactly two gaussians in a fixed order (one for the brown-noise step, one for the transient white noise), whether or not a clap is active. This makes output independent of chunk size and of clap times.
- Room tone: `brown = 0.995 * brown + 0.02 * g1; x = brown * 0.0035`. This is the `NightSynth` recipe and gives about -63 dBFS.
- Clap: for sample index `k` in `[0, 160)` after `round(time * 8000)`, add `g2 * 0.35 * Math.exp(-k / 40)`. Expected hop loudness is about -25 dBFS, so about 37 dB above the floor. The spectrum is flat to 4 kHz, so the centroid is about 2000 Hz.
- `clapSource` mirrors `syntheticNightSource`: a 50 ms `setInterval`, a budget of 40 blocks per tick, `kind: 'demo'`, `stop()` clears the timer, `onEnd` fires when `done`. Default `speed` is 1.

`Math.random` is not used. `performance.now()` is used only for the timer, as in `syntheticNightSource`.

### `index.html`

Plain HTML with `<main>`, `<output id="count">0</output>`, two buttons ("Start" and "Demo") and a line "Audio stays on this device." An inline `<script type="module">` imports `clapApp` from `./main.ts` and `startSession` from `@bsk/engine`, and wires the buttons. A `SensorError` message goes into a `<p role="alert">`. `?demo=1` triggers the Demo button's handler on load. No external URL appears in the file.

Serving: `vite examples/clap-counter` from the workspace root (see tasks). Vite resolves `@bsk/engine` from the root `node_modules` workspace link.

## Data models

```ts
type ClapOut = { claps: number; t: number };     // emitted to UI
type ClapSummary = { claps: number };            // recorder.summary
// recorder.events: { t: number, kind: 'clap', data: { peakDb: number } }
```

## Error handling

- Live permission refused: `startSession` throws `SensorError`. The page shows `error.message` and leaves Demo available.
- Non-finite `db` (for example an all-zero block): the `Number.isFinite(excess)` guard sets the score to 0. A non-finite `centroid` is skipped by the reducer. `FeatureExtractor` returns `db` of -180 for silence, so this is a safety net only.
- Floor not ready (`length < 20`): score 0.

## Testing strategy

All tests are in `clap.test.ts`, run under Node, and call the pipeline directly through `clapApp.pipeline(ctx)` with a stub context (a real `SessionRecorder` and a collecting `emit`). Property-based testing is not used. The behavior depends on a fixed synthetic signal, so a handful of seeded fixtures is the right size.

| Test | Input | Assertion | Requirement |
| --- | --- | --- | --- |
| 5 claps | `DEFAULT_CLAP_SCRIPT`, seed 2026 | count is 5, each time within 0.2 s of truth | 6.2, 6.3 |
| snoring | `NightSynth(SAMPLE_NIGHT.slice(0, 2))`, 270 s | count is 0 | 6.4, 6.5 |
| determinism | two `ClapSynth`, same seed | 15 s of samples equal | 6.6 |
| other seed | different seed | room tone samples differ (the test does not yet also assert that the count stays 5) | 6.7 |
| silence | 0 claps | count 0 | 6.8 |
| long burst | 300 ms broadband, 25 dB above room tone | count 0 | 6.9 |
| low burst | 20 ms noise low-passed under 700 Hz, 25 dB above | count 0 | 6.10 |
| session path | `startSession` with a synchronous demo source | last output `claps` is 5 | 6.11, 4.6 |
| offset sweep | one clap at hop offsets 0 to 90 ms in 10 ms steps | count 1 each (expected to pass) | 6.13 |

Chunk independence (2.5) is tested by comparing `next(800)` repeated against `next(137)` repeated over 15 s. Source behavior with timers (2.10 to 2.13) is tested with vitest fake timers on a short script, which needs no real waiting.

The long-burst and low-burst inputs are built in the test by adding to `ClapSynth` output, using `Biquad.lowpass` and `mulberry32` from `@bsk/engine`, so they are seeded too.

## Risks

- Hop edge: a clap in the last 100 samples of a hop may keep that hop's windowed centroid under 1500 Hz. The Max_Centroid gate covers this, because the next hop of the same event has the full transient. The offset sweep is expected to pass and guards the choice. A clap split over two hops stays within the 2-hop limit (0.1 s span).
- Snoring centroid margin: the breathing noise in `NightSynth` is band-passed 250 to 1600 Hz and the snore buzz is low-passed under 900 Hz, so the centroid should be well below 1500 Hz. The snoring test confirms it.
- `startSession` in Node: it touches the DOM only for the wake lock, and the Clap_Counter sets no `wakeLock`. The first task still checks that the Test_Suite imports and runs `startSession` under Node.

## Workspace integration

- Root `package.json`: add `"examples/*"` to `workspaces`, and extend the root `test` and `typecheck` scripts with `npm -w clap-counter run test` and `npm -w clap-counter run typecheck`. Add `dev:clap`: `vite examples/clap-counter`. Run `npm install` at the `body-signal-kit/` root afterwards.
- `examples/clap-counter/package.json`: `name` `clap-counter`, scripts `test` (`vitest run`) and `typecheck` (`tsc --noEmit -p .`), `dependencies` `{ "@bsk/engine": "1.0.0" }`, `devDependencies` `{ "vitest": "^2.1.8" }` plus the TypeScript version the other packages use.
- `examples/clap-counter/tsconfig.json` extends the engine's strict settings and includes `*.ts`.
- `structure.md` already lists `examples/clap-counter/main.ts` and its test. Update it to list `clap-source.ts` and `index.html` (a steering edit, not in `apps/`).
