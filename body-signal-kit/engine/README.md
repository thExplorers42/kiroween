# @bsk/engine

The skeleton of the body-signal kit: a small TypeScript library that turns a phone's camera and microphone into private health signals. It has no framework dependency and makes no network calls. Both apps in this repo, [Second Heartbeat](../apps/second-heartbeat) and [Night Watch](../apps/night-watch), plus the [clap counter](../examples/clap-counter), are built on it.

```
sensor ─▶ FrameSource ─▶ pipeline (your app) ─▶ emit(output) ─▶ UI
  │            │               │
camera      live or demo    engine DSP primitives, SessionRecorder
mic         (same frame type)
```

## The plugin API

A new app is one `defineApp` object plus UI. The engine opens the sensor (or the demo source), runs your pipeline on every frame, holds a wake lock if you ask, and hands back a session record when you stop.

```ts
import { defineApp, startSession, micSource } from '@bsk/engine';

const app = defineApp<AudioBlock, Output>({
  id: 'my-app',
  name: 'My app',
  sensor: 'mic',
  live: () => micSource({ sampleRate: 8000, blockSize: 800 }),
  demo: () => mySyntheticSource({ seed: 1 }),          // same frame type, no permissions
  pipeline: ({ emit, recorder, mode }) => ({
    push(block) { /* features -> detector -> emit(...) */ },
    finish() { recorder.summary = { /* ... */ }; },
  }),
  wakeLock: false,
});

const session = await startSession(app, 'demo', undefined, { onOutput: render });
const record = await session.stop();
```

If the user refuses the camera or microphone, `startSession` throws a `SensorError` with `code` `denied`, `unavailable` or `insecure` and a plain-language message, so the UI can offer the demo instead.

The smallest complete app is [examples/clap-counter/main.ts](../examples/clap-counter/main.ts).

## What is inside

| Area | Exports | Notes |
|---|---|---|
| Capture | `cameraSource`, `micSource`, `fingerCoverage`, `reduceRgba` | Camera frames are reduced to mean R, G, B over a region on a 24 × 18 grid, then discarded. Torch on request. The mic runs through an AudioWorklet that low-passes and decimates to 8 kHz with processing (echo cancellation, noise suppression, gain control) turned off. |
| Filters | `Biquad`, `Cascade`, `bandpass`, `lowpass4`, `highpass4`, `detrend`, `Ema` | 4th-order Butterworth sections, causal and streaming, primed to avoid start-up ringing. |
| Timing | `UniformResampler` | Camera frames jitter; everything is resampled onto a fixed grid before filtering. Restarts cleanly after dropouts. |
| Spectra | `fft`, `powerSpectrum`, `spectralPeak` | Radix-2 FFT, Hann window, parabolic peak interpolation, SNR, optional sub-harmonic check for sharp pulse waves. |
| Peaks and events | `PeakDetector`, `findPeaks`, `EventDetector`, `RollingPercentile` | Adaptive-threshold peaks with an adjustable refractory period; hysteresis events with min/max duration and gap bridging; rolling percentile for noise floors. |
| Pulse | `PulseEstimator` | PPG/rPPG: AC/DC normalisation → 0.7–3.5 Hz band-pass → peaks → median inter-beat interval, cross-checked with the spectral peak. Quality blends placement, SNR, agreement and regularity, and the BPM is `null` when they disagree. |
| Audio | `FeatureExtractor`, `periodicity`, `AudioRing`, `encodeWav`, `envelope` | Per-hop loudness, low-band ratio, spectral centroid and pitch periodicity; a ring buffer to cut event clips; 16-bit WAV encoding. |
| Demo sources | `PpgSynth`, `syntheticPulseSource`, `NightSynth`, `syntheticNightSource`, `SAMPLE_NIGHT`, `mulberry32` | Deterministic synthetic fingertip PPG (with motion artefacts) and bedroom audio (breathing, snoring, pauses, gasps, rustles) with ground truth. They are the demo modes and the test fixtures. |
| Runtime | `defineApp`, `startSession`, `SessionRecorder`, `holdWakeLock` | |
| Storage | `openLocalStore`, `memoryStore` | IndexedDB sessions and blobs, with a memory fallback for private browsing. `clear()` deletes everything. |

## Tests

```sh
npm -w @bsk/engine test
```

Every primitive has a known-answer fixture test: tones inside and outside the band, `PpgSynth` at 52, 72, 96 and 130 bpm, a slowing heart, motion, an uncovered lens, and `NightSynth` segments with their truth. The apps add their own fixture tests on top (`apps/second-heartbeat/src/coach.test.ts`, `apps/night-watch/src/detector.test.ts`).

## Conventions

Seconds and Hz everywhere. Streaming and causal by default. Seeded randomness only. See [.kiro/steering/signal-processing.md](../.kiro/steering/signal-processing.md).
