# Requirements Document

## Introduction

The clap counter is the third "hello world" app on `@bsk/engine`. It counts hand claps heard by the microphone. Its purpose is to prove that a new app is mostly configuration: one `defineApp` call, one engine-provided live source, one small synthetic demo source, and a pipeline made only of existing engine classes (`FeatureExtractor`, `RollingPercentile`, `EventDetector`).

The app lives in `examples/clap-counter/`. It is not deployed and does not touch `apps/`. All processing happens in the browser and no audio leaves the device.

A clap is a short, loud, broadband onset. The pipeline runs at the engine's fixed hop of 100 ms (800 samples at 8000 Hz), so "short" is measured in hops. A clap is counted when the loud, broadband condition holds for at most 2 consecutive hops (an event span of at most 0.1 s, below the 0.15 s limit).

All open decisions are resolved and recorded at the end of this document.

## Glossary

- **Clap_Counter**: The example app defined in `examples/clap-counter/main.ts`.
- **App_Definition**: The object returned by `defineApp` from `@bsk/engine` for the Clap_Counter, with `id` `'clap-counter'` and `sensor` `'mic'`.
- **Clap_Pipeline**: The `Pipeline<AudioBlock>` returned by `App_Definition.pipeline`. It combines `FeatureExtractor`, `RollingPercentile` and `EventDetector`.
- **Clap_Source**: The deterministic synthetic `FrameSource<AudioBlock>` used as `App_Definition.demo`.
- **Clap_Synth**: The seeded generator inside the Clap_Source that produces the samples.
- **Clap_Script**: An ordered list of clap times in seconds, plus a total duration in seconds, that drives the Clap_Synth.
- **Hop**: One `AudioBlock` of 800 samples at 8000 Hz, which is 0.1 s.
- **Floor**: The `RollingPercentile` at the 10th percentile over the last 600 hop dB values (60 s).
- **Excess_dB**: The hop loudness in dBFS minus the Floor, in dB.
- **Clap_Score**: The Excess_dB of a hop, or 0 when the hop is in Warm_Up or its `db` is not a finite number. The score is passed to `EventDetector` as its score.
- **Max_Centroid**: The highest finite spectral centroid, in Hz, among the hops of one event, from the hop that opened the event to its last hop at or above the `off` threshold. `EventDetector` accumulates it through its reducer and returns it as the event `meta`.
- **Clap_Event**: A `DetectedEvent` from the `EventDetector` whose Max_Centroid is above 1500 Hz. It is recorded with kind `'clap'`.
- **Warm_Up**: The first 20 hops (2 s) of a session, during which the Floor is still filling.
- **Count_Page**: The `index.html` page of the example that shows the clap count.
- **Test_Suite**: The vitest file `examples/clap-counter/clap.test.ts`.
- **SAMPLE_NIGHT**: The 20-minute scripted night exported by `@bsk/engine`.

## Requirements

### Requirement 1: App definition proves engine reuse

**User Story:** As a developer evaluating the engine, I want a complete second-sensor app in about 40 lines, so that I can see a new app is mostly config.

#### Acceptance Criteria

1. THE Clap_Counter SHALL define its App_Definition in `examples/clap-counter/main.ts` with a single call to `defineApp` from `@bsk/engine`.
2. THE App_Definition SHALL set `id` to `'clap-counter'`, `name` to a non-empty string, and `sensor` to `'mic'`.
3. THE App_Definition SHALL set `live` to return `micSource({ sampleRate: 8000, blockSize: 800 })`.
4. THE App_Definition SHALL set `demo` to return a Clap_Source.
5. THE `main.ts` file SHALL contain at most 40 lines including blank lines and comments.
6. THE `main.ts` file SHALL import only from `'@bsk/engine'` and from the example's own Clap_Source module.
7. THE `main.ts` file SHALL use no UI framework.
8. THE App_Definition SHALL leave `wakeLock` unset.

### Requirement 2: Deterministic synthetic clap source

**User Story:** As a judge with no microphone, I want the demo to play scripted claps through the same pipeline as live audio, so that I can see the counter work without a permission prompt.

#### Acceptance Criteria

1. THE Clap_Source SHALL implement `FrameSource<AudioBlock>` with `kind` `'demo'`, `start(push)` and `stop()`.
2. THE Clap_Source SHALL emit `AudioBlock` values with `sampleRate` 8000 and `samples.length` 800, and with `t` equal to the index of the block times 0.1 s.
3. THE Clap_Synth SHALL generate every random value from `mulberry32(seed)` and `gaussian(rand)` from `@bsk/engine`.
4. THE Clap_Synth SHALL produce identical samples, bit for bit, for the same seed and Clap_Script on every run.
5. THE Clap_Synth SHALL produce the same samples regardless of how the requested sample count is split across calls.
6. THE Clap_Synth SHALL generate room tone as brown noise at about -62 dBFS, matching the room tone of `NightSynth`.
7. WHEN the sample clock reaches a time listed in the Clap_Script, THE Clap_Synth SHALL add a transient of 20 ms (160 samples) made of white noise with an exponentially decaying envelope.
8. THE Clap_Synth SHALL expose the Clap_Script clap times as ground truth in seconds.
9. WHERE a script lists N clap times, THE Clap_Synth SHALL add exactly N transients and no others.
10. THE Clap_Source SHALL accept a `speed` option, the number of audio seconds delivered per real second.
11. WHERE `speed` is not set, THE Clap_Source SHALL use real time (speed 1).
12. WHEN the Clap_Script duration has been delivered, THE Clap_Source SHALL stop delivering blocks and call its optional `onEnd` callback.
13. WHEN `stop()` is called, THE Clap_Source SHALL cancel its timer and deliver no further blocks.
14. THE default Clap_Script SHALL list 5 clap times, each at least 3 s after the start and at least 1 s after the previous clap, with a total duration of 15 s.
15. THE Clap_Source module SHALL contain no call to `Math.random`.

### Requirement 3: Clap detection pipeline

**User Story:** As a user, I want a sharp clap counted once and speech, snoring or room noise not counted, so that the number on screen is believable.

#### Acceptance Criteria

1. WHEN an `AudioBlock` is pushed, THE Clap_Pipeline SHALL pass the block's samples to `FeatureExtractor` with sample rate 8000 and FFT size 1024 and take `db` and `centroid` from the result.
2. WHEN features for a hop are computed, THE Clap_Pipeline SHALL compute Excess_dB as `db` minus the Floor value from before that hop was added.
3. WHEN features for a hop are computed, THE Clap_Pipeline SHALL add the hop `db` to the Floor after computing Excess_dB.
4. WHEN `EventDetector` returns an event whose Max_Centroid is above 1500 Hz, THE Clap_Pipeline SHALL treat the event as a Clap_Event.
5. WHEN `EventDetector` returns an event whose Max_Centroid is 1500 Hz or below, THE Clap_Pipeline SHALL count no clap for that event.
6. THE Clap_Pipeline SHALL configure `EventDetector` with `on` 15 (dB), `off` 10 (dB), `minDuration` 0 s, `maxDuration` 0.15 s and `bridge` 0 s, and with a reducer that keeps the highest finite centroid of the frames it receives.
7. WHEN `EventDetector` returns a Clap_Event, THE Clap_Pipeline SHALL count one clap.
8. WHILE a Clap_Score stays at or above 10 for 3 or more consecutive hops (a span above 0.15 s), THE Clap_Pipeline SHALL count no clap for that sound.
9. WHILE the session is in Warm_Up, THE Clap_Pipeline SHALL set the Clap_Score of every hop to 0.
10. IF a sound is loud for at most 2 consecutive hops but every hop of its event has a centroid of 1500 Hz or below, THEN THE Clap_Pipeline SHALL count no clap for that sound.
11. IF a hop has a `db` that is not a finite number, THEN THE Clap_Pipeline SHALL set the Clap_Score of that hop to 0.
12. IF a hop has a `centroid` that is not a finite number, THEN THE Clap_Pipeline SHALL leave that centroid out of the Max_Centroid.
13. THE Clap_Pipeline SHALL express every loudness threshold in dB above the Floor and use no absolute dBFS threshold.

### Requirement 4: Output and recording

**User Story:** As a UI author, I want the running count and clap times delivered through the standard runtime hooks, so that any UI can show them.

#### Acceptance Criteria

1. WHEN the Clap_Pipeline counts a clap, THE Clap_Pipeline SHALL call `ctx.emit` with an output object containing the new total `claps` and the clap time `t` in seconds.
2. WHEN the Clap_Pipeline counts a clap, THE Clap_Pipeline SHALL call `ctx.recorder.event` with the clap time, kind `'clap'` and the Excess_dB peak.
3. WHEN a session starts, THE Clap_Pipeline SHALL begin with a count of 0.
4. WHEN `finish()` is called on the Clap_Pipeline, THE Clap_Pipeline SHALL call `EventDetector.flush()`, count the returned event if one is returned and its Max_Centroid is above 1500 Hz, and store the final count in `ctx.recorder.summary.claps`.
5. THE reported time `t` of a Clap_Event SHALL be the hop time of the first loud hop, in seconds.
6. WHEN `startSession(app, 'demo', undefined, handlers)` is used, THE Clap_Counter SHALL deliver the same `onOutput` sequence as pushing the Clap_Source blocks directly into the Clap_Pipeline.

### Requirement 5: Count page

**User Story:** As a first-time visitor, I want one button and one big number, so that I know what to tap within 3 seconds.

#### Acceptance Criteria

1. THE Count_Page SHALL show the current clap count as text.
2. THE Count_Page SHALL provide a "Start" control that starts a live session and a "Demo" control that starts a demo session.
3. WHEN a session emits an output, THE Count_Page SHALL update the displayed count to the value of `claps`.
4. IF `startSession` throws a `SensorError`, THEN THE Count_Page SHALL show the error message and keep the "Demo" control available.
5. WHERE the Count_Page URL contains `?demo=1`, THE Count_Page SHALL start a demo session on load without a permission prompt.
6. THE Count_Page SHALL load no script, font or style from another origin and make no network request.
7. THE Count_Page SHALL show the text "Audio stays on this device." near the count.

### Requirement 6: Fixture tests

**User Story:** As the engine maintainer, I want the example to carry tests with known answers, so that a regression in the engine or in the thresholds fails a named test.

#### Acceptance Criteria

1. THE Test_Suite SHALL run under vitest in Node without a DOM and without timers that wait for real time.
2. WHEN the Test_Suite feeds the default Clap_Script (5 claps) through the Clap_Pipeline, THE Test_Suite SHALL assert that the final count is exactly 5.
3. WHEN the Test_Suite feeds the default Clap_Script through the Clap_Pipeline, THE Test_Suite SHALL assert that every counted clap time is within 0.2 s of its scripted time, in order.
4. WHEN the Test_Suite feeds the snoring segment of `SAMPLE_NIGHT` through the Clap_Pipeline, THE Test_Suite SHALL assert that the final count is 0.
5. THE Test_Suite SHALL build the snoring input with `NightSynth` using the leading breathing and snoring segments of `SAMPLE_NIGHT` (`SAMPLE_NIGHT.slice(0, 2)`, 270 s) and its default seed.
6. WHEN the Test_Suite creates two Clap_Synth instances with the same seed and script, THE Test_Suite SHALL assert that their first 15 s of samples are equal.
7. WHEN the Test_Suite creates two Clap_Synth instances with different seeds, THE Test_Suite SHALL assert that their room tone samples differ and that the counted claps are still 5.
8. WHEN the Test_Suite runs a script with 0 claps, THE Test_Suite SHALL assert that the final count is 0.
9. WHEN the Test_Suite runs a script with a 300 ms burst of broadband noise, 25 dB above the room tone, THE Test_Suite SHALL assert that the final count is 0.
10. WHEN the Test_Suite runs a script with a 20 ms burst of noise low-passed below 700 Hz, 25 dB above the room tone, THE Test_Suite SHALL assert that the final count is 0.
11. WHEN the Test_Suite runs the demo through `startSession` with a source that delivers all blocks synchronously, THE Test_Suite SHALL assert that the last `onOutput` value has `claps` equal to 5.
12. THE Test_Suite SHALL assert user-visible results (count and clap times) and no internal pipeline state.
13. WHEN the Test_Suite runs a single-clap script once for each clap offset within a hop from 0 ms to 90 ms in steps of 10 ms, THE Test_Suite SHALL assert that the final count is exactly 1 for every offset. This assertion is expected to pass, because Max_Centroid uses every hop of the event.

### Requirement 7: Placement, privacy and workspace integration

**User Story:** As the maintainer of the kit, I want the example to follow the same rules as the apps, so that it adds no exceptions to audit.

#### Acceptance Criteria

1. THE Clap_Counter SHALL import only from `'@bsk/engine'` and never from a deep engine path.
2. THE Clap_Counter source and test files SHALL contain no `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`, `WebSocket`, `EventSource` or remote `import()`.
3. THE Clap_Counter SHALL leave every file under `apps/` and `engine/src/` unchanged.
4. WHEN `npm test` is run from `body-signal-kit/`, THE workspace SHALL run the Test_Suite along with the engine tests.
5. WHEN `npm run typecheck` is run from `body-signal-kit/`, THE workspace SHALL typecheck the files of `examples/clap-counter/` in strict mode.
6. THE Clap_Counter SHALL use the event kind string literal `'clap'`.
7. THE root `package.json` SHALL list `"examples/*"` in `workspaces` and SHALL include the `clap-counter` workspace in its `test` and `typecheck` scripts.
8. THE file `examples/clap-counter/package.json` SHALL set `name` to `clap-counter`, a `devDependencies` entry `vitest` at `^2.1.8`, and a `dependencies` entry `@bsk/engine` at `1.0.0`.
9. WHEN the workspaces list has been edited, THE maintainer SHALL run `npm install` at the `body-signal-kit/` root.
10. THE file `.kiro/steering/structure.md` SHALL list `clap-source.ts` and `index.html` under `examples/clap-counter/`.

## Resolved decisions

1. **Synthetic source location.** Resolved: it stays in `examples/clap-counter/clap-source.ts`. `engine/src/demo/` is unchanged and `.kiro/steering/structure.md` is updated (criterion 7.10).
2. **How the Test_Suite is run.** Resolved: add `"examples/*"` to the root workspaces. The example package is `clap-counter` with `vitest` `^2.1.8` as a devDependency and `@bsk/engine` `1.0.0` as a dependency. The root `test` and `typecheck` scripts include it. `npm install` runs at the root after the edit (criteria 7.4, 7.5, 7.7 to 7.9).
3. **Snoring segment.** Resolved: the first 270 s of `SAMPLE_NIGHT` (90 s breathing plus 180 s snoring), as in criterion 6.5.
4. **Hop resolution and clap spacing.** Resolved: onset duration is measured in 0.1 s hops, so "under 150 ms" means at most 2 loud hops. Claps closer than about 0.2 s merge into one event. The minimum spacing of 1 s in the default Clap_Script is accepted, and no requirement covers rapid clapping.
5. **Clap at the end of a hop.** Resolved: the pipeline gates on the Max_Centroid of the event instead of the centroid of single hops. `EventDetector` has no per-hop gate. It takes a score and an optional reducer, which runs for the opening hop and for every later hop whose score is at or above `off`. The score therefore carries only loudness (criteria 3.4, 3.5, 3.6), and the centroid check happens when the event closes. Criterion 6.13 is expected to pass.
6. **`startSession` under Node.** Resolved: `startSession` touches the DOM only through the wake lock, and the Clap_Counter does not request one. The first task still verifies that the Test_Suite can import and run `startSession` in Node.
