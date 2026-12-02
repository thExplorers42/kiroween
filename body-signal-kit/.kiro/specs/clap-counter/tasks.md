# Implementation Plan: clap counter

## Overview

Build the clap counter in `examples/clap-counter/`: workspace wiring, a seeded clap source, the `main.ts` app definition, fixture tests, a count page and a final audit. Nothing under `apps/` changes.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "3.1", "3.2"] },
    { "id": 3, "tasks": ["3.3", "4.1", "4.2", "4.3", "4.4", "4.5", "5", "6"] },
    { "id": 4, "tasks": ["7"] },
    { "id": 5, "tasks": ["8"] },
    { "id": 6, "tasks": ["9"] }
  ]
}
```

## Tasks

- [x] 1. Workspace wiring and Node check
  - Add `"examples/*"` to `workspaces` in the root `package.json`. Create `examples/clap-counter/package.json` with `name` `clap-counter`, scripts `test` and `typecheck`, `devDependencies` `vitest` `^2.1.8` (plus `typescript` at the version the other packages use) and `dependencies` `@bsk/engine` `1.0.0`. Add a strict `tsconfig.json`. Extend the root `test` and `typecheck` scripts with `npm -w clap-counter run test` and `npm -w clap-counter run typecheck`. Add `dev:clap` as `vite examples/clap-counter`.
  - After editing the workspaces, run `npm install` at the `body-signal-kit/` root.
  - Confirm that `startSession` and `SessionRecorder` import and run under vitest in Node without a DOM. `startSession` touches the DOM only for the wake lock, which this app does not request.
  - Do not edit anything under `apps/`.
  - _Requirements: 6.1, 7.3, 7.4, 7.5, 7.7, 7.8, 7.9_

- [x] 2. Synthetic clap source
  - [x] 2.1 Write `ClapSynth` in `examples/clap-counter/clap-source.ts`
    - Seeded `mulberry32` and `gaussian`, two draws per sample in fixed order, brown-noise room tone at about -63 dBFS, 160-sample exponentially decaying white-noise transient (time constant 40 samples, gain 0.35) at each scripted time, `truth` list, `done` flag, chunk-independent `next(count)`.
    - Export `ClapScript` and `DEFAULT_CLAP_SCRIPT` with claps at 3.04, 5.55, 8.06, 10.52 and 13.03 s and duration 15 s.
    - _Requirements: 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.14, 2.15, 7.2_
  - [x] 2.2 Write `clapSource()`
    - `FrameSource<AudioBlock>` with `kind: 'demo'`, 800-sample blocks at 8000 Hz, `t` equal to block index times 0.1 s, `speed` option (default 1), per-tick work budget, `onEnd`, and `stop()` that clears the timer.
    - _Requirements: 2.1, 2.2, 2.10, 2.11, 2.12, 2.13_
  - [x]* 2.3 Write source tests in `clap.test.ts`
    - Same seed gives equal 15 s of samples. Different seed gives different room tone. `next(800)` repeated equals `next(137)` repeated. Block shape and `t` values. `onEnd` and `stop()` with vitest fake timers on a 1 s script.
    - _Requirements: 2.2, 2.4, 2.5, 2.12, 2.13, 6.6, 6.7_

- [x] 3. App definition and pipeline in `main.ts`
  - [x] 3.1 Write `clapApp` with `defineApp`
    - `id: 'clap-counter'`, `sensor: 'mic'`, `live` returns `micSource({ sampleRate: 8000, blockSize: 800 })`, `demo` returns `clapSource()`, no `wakeLock`. Import only from `'@bsk/engine'` and `./clap-source`. No UI framework.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.6, 1.7, 1.8, 7.1, 7.6_
  - [x] 3.2 Write the pipeline
    - `FeatureExtractor(8000, 1024)`, `RollingPercentile(600, 0.1)`, `EventDetector<number>({ on: 15, off: 10, minDuration: 0, maxDuration: 0.15, bridge: 0 }, reduce)`. Excess dB is read before the hop is pushed to the floor. Score is the excess dB, or 0 during warm-up (fewer than 20 floor values) or when it is not finite. Push `det.push(t, score, { centroid })`. The reducer keeps the highest finite centroid, so the event `meta` is the Max_Centroid.
    - On each event with `meta > 1500`: increment the count, set `recorder.summary.claps`, call `recorder.event(e.start, 'clap', { peakDb })` and `emit({ claps, t })`. `finish()` flushes the detector and counts the result under the same `meta > 1500` check. Summary starts at `{ claps: 0 }`.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 4.1, 4.2, 4.3, 4.4, 4.5_
  - [x] 3.3 Check the line budget
    - Run `wc -l examples/clap-counter/main.ts` and confirm at most 40.
    - _Requirements: 1.5_

- [x] 4. Fixture tests for counting
  - [x] 4.1 Five scripted claps
    - Feed `DEFAULT_CLAP_SCRIPT` (seed 2026) through `clapApp.pipeline` with a stub context. Assert count 5 and each clap time within 0.2 s of truth, in order.
    - _Requirements: 6.1, 6.2, 6.3, 6.12_
  - [x] 4.2 Snoring segment gives zero
    - Feed `NightSynth(SAMPLE_NIGHT.slice(0, 2))` (270 s, default seed) in 800-sample blocks. Assert count 0.
    - _Requirements: 6.4, 6.5, 6.12_
  - [x] 4.3 Negative fixtures
    - Zero-clap script gives 0. A 300 ms broadband burst 25 dB above room tone gives 0. A 20 ms burst low-passed under 700 Hz, 25 dB above room tone, gives 0. Build the bursts with `mulberry32`, `gaussian` and `Biquad.lowpass` from `@bsk/engine`.
    - _Requirements: 3.8, 3.10, 6.8, 6.9, 6.10_
  - [x] 4.4 Hop offset sweep
    - Single-clap script at offsets 0 to 90 ms in 10 ms steps within a hop. Assert count 1 each. This is expected to pass because the gate uses the Max_Centroid of the whole event. A failure is a defect in the pipeline or the source, not a reason to change the requirements.
    - _Requirements: 3.4, 3.5, 6.13_
  - [x]* 4.5 Warm-up and bad-input checks
    - A clap at 1 s (inside warm-up) is not counted. A block of zeros and a block with `NaN` samples add no clap and throw no error. Add a case where a clap straddles a hop edge and the first hop alone has a centroid at or below 1500 Hz, to show the event is still counted.
    - _Requirements: 3.9, 3.11, 3.12_

- [x] 5. Session path test
  - Build a test-only copy of `clapApp` whose `demo` returns a synchronous source over `ClapSynth`. Run it under Node, with no DOM, through `startSession(app, 'demo', undefined, { onOutput })`, then `stop()`. Assert the last output has `claps` 5, the output sequence equals the sequence from pushing the same blocks directly into the pipeline, `record.events` has 5 `'clap'` events, and `record.summary.claps` is 5. Assert that stopping with a clap still open counts it.
  - _Requirements: 4.1, 4.2, 4.4, 4.6, 6.11_

- [x] 6. Count page
  - Write `examples/clap-counter/index.html`: `<output>` for the count, Start and Demo buttons, the line "Audio stays on this device.", a `role="alert"` paragraph for `SensorError` messages, and an inline module script that wires `startSession`. Support `?demo=1`. Use no external URL, script, font or style.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [x] 7. Privacy and placement scan
  - Search `examples/clap-counter/` for `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, `import(` and `Math.random`. Confirm all imports from the engine use `'@bsk/engine'`. Confirm `git status` shows no change under `apps/` or `engine/src/`.
  - _Requirements: 2.15, 7.1, 7.2, 7.3_

- [x] 8. Full run and steering update
  - Run `npm test` and `npm run typecheck` from `body-signal-kit/`. Update `.kiro/steering/structure.md` to list `clap-source.ts` and `index.html` under `examples/clap-counter/`.
  - _Requirements: 7.4, 7.5, 7.10_

- [ ] 9. Browser check of the page
  - Run `npm run dev:clap` manually in a terminal. Open `?demo=1` at 390 by 844 px and confirm the count reaches 5 and the network request list is empty. Ask the `demo-walker` agent if a recorded screenshot is wanted.
  - _Requirements: 5.1, 5.3, 5.5, 5.6_

## Notes

- Tasks marked with `*` are optional extra checks.
- Run test commands once (`npm test`), never in watch mode. Run one dev server at a time.
