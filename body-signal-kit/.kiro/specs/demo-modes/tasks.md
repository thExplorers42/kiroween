# Tasks: demo modes

- [ ] 1. Synthetic sources in the engine (sources done; determinism tests open)
  - [x] `PpgSynth` and `syntheticPulseSource` with a `speed` option; `NightSynth`, `SAMPLE_NIGHT` and `syntheticNightSource` with chunk-independent generation and a 12 ms work cap per tick.
  - [ ] Determinism and chunking-invariance tests in `engine/test/`. No test compares two seeds or two chunk sizes of `NightSynth` yet (the clap counter tests do this for `ClapSynth` only).
  - _Requirements: 1.2, 4.1, 4.5, 5.1, 6.2_

- [ ] 2. Second heartbeat demo curve
  - `apps/second-heartbeat/src/demo.ts` with `DEMO_SEED`, `demoHeartRate(timeline)` and `DEMO_MOTION`, wired so the pipeline sets the timeline when phases change.
  - _Requirements: 3.1, 3.2, 3.3, 6.1_

- [ ] 3. Second heartbeat demo outcome test
  - `demo.test.ts` running the full pipeline on the demo curve without timers.
  - _Requirements: 3.4, 6.3_

- [ ] 4. Night watch sample night
  - `app.demo` returns `syntheticNightSource({ script: SAMPLE_NIGHT, seed: 1031, speed: 40 })`, progress bar from `t / synth.duration`, fast-forward look, sample clock from 02:13:00, stop mid-way shows a partial tape.
  - _Requirements: 4.1, 4.2, 4.3, 4.6_

- [ ] 5. Night watch demo outcome test
  - `demo.test.ts`: 3 pauses matching truth, at least 60 snores, none in the quiet segment.
  - _Requirements: 4.4, 6.3_

- [ ] 6. Entry points and labels
  - Demo buttons on intro and error screens, `?demo=1` and `speed=N`, `DEMO` and `SAMPLE TAPE` badges on every screen and on the printed summary, demo labels in history.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.5_

- [ ] 7. No hard-coded results
  - Search app code for fixed BPM arrays or event lists used in demo mode and remove any found.
  - _Requirements: 1.1, 1.3_

- [ ] 8. Smoothness check
  - Profile the sample night at 40x on a mid-range Android phone in Chrome remote devtools. No long task over 50 ms.
  - _Requirements: 5.1, 5.2_

- [ ] 9. Playwright walk
  - Use the `demo-walker` agent: both demos at 390 by 844 on the production URLs, screenshots, console errors, network requests after load.
  - _Requirements: 2.3, 2.4, 3.4, 4.4_
