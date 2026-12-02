# Tasks: signal engine

- [x] 1. Workspace and engine package
  - `body-signal-kit/package.json` with workspaces `engine` and `apps/*`, scripts `test`, `typecheck`, `build`.
  - `engine/package.json` (`@bsk/engine`, exports `./src/index.ts`), strict `tsconfig.json`, vitest.
  - _Requirements: 8.1_

- [x] 2. Capture types and sensor errors
  - `FrameSource`, `CameraFrame`, `AudioBlock`, `SensorError`, `toSensorError`, `mediaAvailable` in `capture/types.ts`.
  - _Requirements: 1.6, 2.5, 8.5_

- [x] 3. Causal filters
  - `Biquad` with steady-state priming, `Cascade`, 4th-order `bandpass`, `lowpass4`, `highpass4`, `filterArray`, `detrend`, `Ema`.
  - Fixture tests in `filters.test.ts`: pass band, drift, 10 Hz rejection, no start-up ringing, ramp removal.
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 4. Uniform resampler
  - `UniformResampler` with linear interpolation and grid restart on gaps over 0.5 s or a backwards clock.
  - Tests with jittered timestamps and a dropout.
  - _Requirements: 3.5, 3.6_

- [ ] 5. Peaks, spectrum and events (code and tests done; ring-buffer cleanup open)
  - `PeakDetector`, `findPeaks`, `median`, `percentile`; `fft`, `powerSpectrum`, `spectralPeak`; `EventDetector`, `RollingPercentile`.
  - Tests in `peaks-events.test.ts`, including `percentile`.
  - [ ] Still open: replace `Array.shift()` and per-push sorting in `PeakDetector` and `RollingPercentile` with ring buffers (see `signal-processing.md`). Both still use `shift()` and sort per push.
  - _Requirements: 3.7, 3.8, 3.9, 3.10_

- [x] 6. Pulse estimator
  - `PulseEstimator` with AC over DC, band-pass, peaks, spectral cross-check, quality score, labels and hints.
  - Tests in `pulse.test.ts` on `PpgSynth` fixtures: four heart rates, a slowing heart, motion, warm-up, uncovered lens.
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

- [ ] 7. Camera source (code and unit tests done; torch check by hand open)
  - `cameraSource` with ROI reduction, `requestVideoFrameCallback`, torch, `reduceRgba`, `fingerCoverage`.
  - Unit tests for `reduceRgba` and `fingerCoverage` on synthetic pixel buffers are in `camera.test.ts`.
  - [ ] Still open: check torch by hand on Android Chrome.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7_

- [ ] 8. Microphone source (code done; decimator test open)
  - Inline worklet with low-pass and decimation, `micSource` with processing turned off and sample-count timestamps.
  - [ ] Still open: extract the decimator into a pure function and test it at 44.1 kHz and 48 kHz input. It still lives inside the worklet string, so there is no test.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 9. Audio features and clip buffer
  - `FeatureExtractor`, `periodicity`, `AudioRing`, `encodeWav`, `envelope`.
  - Tests in `audio.test.ts` against `NightSynth` truth segments and a WAV header parse.
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 10. Recorder, storage and wake lock
  - `SessionRecorder` with throttled series, `openLocalStore` with memory fallback and `clear()`, `holdWakeLock` with re-acquire on visibility.
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 7.1, 7.2, 7.3_

- [ ] 11. App runtime (code done; `app.test.ts` open)
  - `defineApp` and `startSession`: one pipeline for both modes, wake lock, idempotent `stop()`, source stopped on failed start.
  - [ ] Still open: `app.test.ts` with a fake source and a source whose `start` rejects. The file does not exist. `startSession` is only exercised through the clap counter session tests.
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 12. Clap counter example
  - `examples/clap-counter/main.ts` (39 lines), `clapSource` and `ClapSynth` in `clap-source.ts` with `mulberry32`, and `clap.test.ts` (5 claps counted, 0 on snoring).
  - The file is copied into the engine README section "Build your own app".
  - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [ ] 13. Public exports and privacy check
  - `src/index.ts` exports only the public API listed in the design. Not verified: it also exports `toSensorError`, `mediaAvailable`, `memoryStore`, `newId` and `scriptDuration`, which the design list omits, so either the list or the exports need a decision.
  - Run `/privacy-audit` and confirm no network calls in `engine/src`. A grep finds no `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon` in `engine/src`, but the audit itself has not been recorded as run.
  - _Requirements: 6.5_
