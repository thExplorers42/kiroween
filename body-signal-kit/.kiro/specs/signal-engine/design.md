# Design: signal engine

## Overview

Four layers. Only capture, runtime and storage touch browser APIs, so signal, audio and demo code runs under vitest in Node.

```
 live: cameraSource ─► CameraFrame {t,r,g,b,lumaStd} ─┐
 live: micSource ───► AudioBlock {t,samples,8000} ────┤
 demo: syntheticPulseSource / syntheticNightSource ────┤   same frame types
                                                       ▼
                     startSession(app, mode, params, handlers)
                                                       │
                     app.pipeline(ctx).push(frame)  ── uses ── signal/*, audio/*
                                                       │
                     ctx.emit(out) ─► UI          ctx.recorder.event/point
                                                       │
                     stop() ─► SessionRecord ─► openLocalStore(app.id).putSession
```

Sequence for a session:

```
UI            startSession          source             pipeline          recorder
 │ start(mode) ──►│ new recorder ─────────────────────────────────────────►│
 │                │ app.pipeline(ctx) ───────────────────►│                 │
 │                │ source.start(push) ─►│                 │                 │
 │                │                      │ frame ─────────►│ emit(out) ─► UI │
 │                │ holdWakeLock (if set)│                 │ event/point ───►│
 │ stop() ───────►│ source.stop ────────►│                 │                 │
 │                │ pipeline.finish() ──────────────────►│                 │
 │◄── SessionRecord ◄──────────────────────────────────────────── finish() ─│
```

## Interfaces (as implemented in `engine/src`)

```ts
// capture/types.ts
export interface FrameSource<F> {
  readonly kind: 'camera' | 'mic' | 'demo';
  start(push: (frame: F) => void): Promise<void>;
  stop(): void;
}
export interface CameraFrame { t: number; r: number; g: number; b: number; lumaStd: number }
export interface AudioBlock { t: number; samples: Float32Array; sampleRate: number }
export class SensorError extends Error {
  code: 'denied' | 'unavailable' | 'insecure' | 'unknown';
}

// capture/camera.ts
export interface CameraOptions {
  facing: 'environment' | 'user';
  torch?: boolean;
  roi?: { x: number; y: number; w: number; h: number }; // fractions of the frame
  grid?: { w: number; h: number };                       // default 24 x 18
}
export interface CameraSource extends FrameSource<CameraFrame> {
  readonly video: HTMLVideoElement;
  torchSupported: boolean;
  setTorch(on: boolean): Promise<boolean>;
}
export function cameraSource(opts: CameraOptions): CameraSource;
export function fingerCoverage(f: Pick<CameraFrame, 'r' | 'g' | 'b' | 'lumaStd'>): number;

// capture/mic.ts
export interface MicOptions { sampleRate?: number; blockSize?: number } // 8000, 800
export function micSource(opts?: MicOptions): MicSource;

// signal/filters.ts
export interface Filter { process(x: number): number; reset(): void }
export class Biquad implements Filter {
  static lowpass(fs: number, f0: number, q?: number): Biquad;
  static highpass(fs: number, f0: number, q?: number): Biquad;
}
export class Cascade implements Filter { constructor(stages: Filter[]) }
export function bandpass(fs: number, low: number, high: number): Cascade; // 4th-order Butterworth HP x LP
export function lowpass4(fs: number, f0: number): Cascade;
export function highpass4(fs: number, f0: number): Cascade;
export function filterArray(filter: Filter, xs: ArrayLike<number>): Float64Array;
export function detrend(xs: ArrayLike<number>): Float64Array;
export class Ema { constructor(alpha: number); push(x: number): number; value: number | null }

// signal/resample.ts
export class UniformResampler {
  constructor(fs: number, maxGap?: number); // maxGap 0.5 s
  push(t: number, v: number): { t: number; v: number }[];
  reset(): void;
}

// signal/peaks.ts
export interface PeakOptions { fs: number; refractory: number; thresholdRatio?: number /* default 0.3 */; window?: number /* default 4 s */ }
export interface Peak { t: number; value: number; index: number }
export class PeakDetector {
  constructor(opts: PeakOptions);
  push(t: number, v: number): Peak | null;      // peak is delayed by refractory / 2
  setRefractory(seconds: number): void;          // adaptive spacing, see Peaks
  readonly refractory: number;
  reset(): void;
}
export function findPeaks(xs: ArrayLike<number>, opts: PeakOptions): Peak[];
export function median(xs: number[]): number;
export function percentile(xs: ArrayLike<number>, p: number): number;

// signal/fft.ts
export function fft(re: Float64Array, im: Float64Array): void;
export function powerSpectrum(xs: ArrayLike<number>, size?: number): Float64Array;
export interface SpectralPeak { freq: number; snr: number }
export function spectralPeak(
  xs: ArrayLike<number>, fs: number, lo: number, hi: number,
  opts?: { size?: number; preferFundamental?: boolean },   // size: FFT points; preferFundamental: favour a clear peak at 1/2 or 1/3 of the strongest bin
): SpectralPeak | null;

// signal/events.ts
export interface EventDetectorOptions { on: number; off: number; minDuration: number; maxDuration?: number; bridge?: number }
export interface DetectedEvent<M = unknown> { start: number; end: number; peak: number; meta: M }
export class EventDetector<M = undefined> {
  constructor(opts: EventDetectorOptions, reduce?: (acc: M | undefined, frame: unknown) => M);
  push(t: number, score: number, frame?: unknown): DetectedEvent<M> | null;
  flush(): DetectedEvent<M> | null;
  readonly isOpen: boolean;
}
export class RollingPercentile { constructor(size: number, p: number); push(x: number): void; readonly value: number }

// signal/pulse.ts
export type QualityLabel = 'searching' | 'poor' | 'fair' | 'good';
export interface PulseInput { t: number; value: number; placement: number }
export interface PulseFrame {
  t: number;
  wave: number;               // 0.7-3.5 Hz band-passed, normalised; used for beat detection
  shape: number;              // 0.5-8 Hz band (upper edge min(8, 0.4 * fs)), normalised; for drawing: keeps the upstroke and dicrotic notch
  beatAt: number | null;
  bpm: number | null; bpmRaw: number | null;
  quality: number; label: QualityLabel; hints: string[];
}
export class PulseEstimator {
  constructor(opts?: { fs?: number; band?: [number, number]; window?: number });
  push(input: PulseInput): PulseFrame[];
  readonly current: PulseFrame | null;
  reset(): void;
}

// signal/random.ts
export function mulberry32(seed: number): () => number;
export function gaussian(rand: () => number): number;

// audio/features.ts
export interface AudioFeatures { t: number; db: number; lowRatio: number; centroid: number; periodicity: number }
export class FeatureExtractor { constructor(sampleRate?: number, fftSize?: number); push(t: number, hop: Float32Array): AudioFeatures; reset(): void }

// audio/ring.ts
export class AudioRing { constructor(sampleRate: number, seconds: number); push(s: Float32Array): void; readonly time: number; slice(start: number, end: number): Float32Array }
export function encodeWav(samples: Float32Array, sampleRate: number): Blob;
export function envelope(samples: Float32Array, buckets: number): Float32Array;

// runtime/app.ts
export type Mode = 'live' | 'demo';
export interface PipelineContext<Out, S> { mode: Mode; recorder: SessionRecorder<S>; emit(out: Out): void }
export interface Pipeline<F> { push(frame: F): void; finish?(): void | Promise<void> }
export interface AppDefinition<F, Out, S, P = void> {
  id: string; name: string; sensor: 'camera' | 'mic';
  live(params: P): FrameSource<F>;
  demo(params: P): FrameSource<F>;
  pipeline(ctx: PipelineContext<Out, S>, params: P): Pipeline<F>;
  wakeLock?: boolean;
}
export function defineApp<F, Out, S, P>(def: AppDefinition<F, Out, S, P>): AppDefinition<F, Out, S, P>;
export function startSession<F, Out, S, P>(app: AppDefinition<F, Out, S, P>, mode: Mode, params: P,
  handlers: { onOutput(out: Out): void; onWakeLock?(active: boolean): void }): Promise<RunningSession<F, S>>;

// runtime/recorder.ts
export interface SessionRecord<S> {
  id: string; app: string; mode: Mode; startedAt: number; endedAt: number;
  events: { t: number; kind: string; data: unknown }[];
  series: Record<string, [number, number][]>;
  summary: S;
}

// storage/local.ts
export interface LocalStore {
  readonly persistent: boolean;
  putSession<S>(s: StoredSession<S>): Promise<void>;
  getSession<S>(id: string): Promise<StoredSession<S> | undefined>;
  listSessions<S>(app?: string): Promise<StoredSession<S>[]>;
  deleteSession(id: string): Promise<void>;
  putBlob(key: string, blob: Blob): Promise<void>;
  getBlob(key: string): Promise<Blob | undefined>;
  deleteBlobs(prefix: string): Promise<void>;
  clear(): Promise<void>;
}
export function openLocalStore(name: string): Promise<LocalStore>;
```

## Algorithms

### Camera reduction

- Each frame: `drawImage` of the ROI into a 24 by 18 canvas, `getImageData`, then `reduceRgba` sums R, G, B and luma (0.299, 0.587, 0.114) over 432 pixels. Cost is well under 1 ms per frame.
- Frames are scheduled with `requestVideoFrameCallback` when present, else `requestAnimationFrame`.
- `fingerCoverage = redness * brightness * uniformity`, with `redness = clamp01((r/g - 1.3) / 1.2)`, `brightness = clamp01((r - 40) / 60)`, `uniformity = clamp01(1 - (lumaStd - 12) / 25)`.

### Microphone worklet

- Two biquad low-pass sections at about 0.45 times the target rate (3.6 kHz for 8 kHz) at the context rate, then linear-interpolation decimation by `contextRate / targetRate` (6.0 at 48 kHz, 5.5125 at 44.1 kHz).
- Output fills a `blockSize` buffer that is posted to the main thread. A muted gain node keeps the graph pulling.

### Band-pass

- `bandpass(fs, low, high)` is a cascade of two RBJ high-pass sections at `low` and two low-pass sections at `high` with Q 0.5412 and 1.3066, which gives a 4th-order Butterworth response on each edge.
- Each `Biquad` primes its state on the first sample using its DC gain, so a constant camera offset of about 90 does not ring for seconds.

### Uniform resampling

- Emits grid points `nextT, nextT + 1/fs, ...` up to each new input time, by linear interpolation between the previous and current inputs. A gap over `maxGap` or a backwards clock restarts the grid at the new sample.

### Peaks

- A sample is a peak when it is the strict maximum within plus or minus `refractory / 2`, is positive, exceeds `thresholdRatio` times the amplitude reference, and comes at least `refractory` seconds after the last peak. Output is delayed by `refractory / 2`.
- Amplitude reference: `max(90th percentile of |x| over window, 0.5 * max |x| over window)`. The half-max floor lets sparse spikes still set the scale.
- `PeakOptions` defaults: `thresholdRatio` 0.3, `window` 4 s. `PulseEstimator` overrides `thresholdRatio` to 0.35 and starts at `refractory` 0.3 s (200 bpm), `window` 4 s.
- Adaptive refractory: `setRefractory(seconds)` changes the spacing (and the half-window) while running, so slow hearts do not double count. `PulseEstimator` calls it once per second after each spectral update with `clamp(0.6 * beat interval, 0.28, 0.75)` s, where the beat interval is `1 / spectral freq` when the spectral SNR is above 2.5, else 0.5 s (which gives 0.3 s).

### Spectral peak

- Hann window, mean removed, zero-padded to `size` points, default `max(4 * nextPow2(n), 1024)`. For 10 s at 30 Hz that is 2048 points, 0.0146 Hz or 0.88 bpm per bin.
- Strongest bin in `[lo, hi]`, refined by parabolic interpolation. With `preferFundamental`, a clear local maximum at 1/3 or 1/2 of the strongest bin's frequency wins instead, because sharp pulse waves put much of their power in harmonics. `PulseEstimator` sets it. SNR is mean power within the main lobe divided by mean power of the rest of the band.

### Pulse estimator

- Per resampled sample: slow mean by EMA (alpha 0.05), AC over DC with sign flipped, band-pass, amplitude-normalized `wave` clamped to plus or minus 1.6, a second wider band-pass (0.5 to `min(8, 0.4 * fs)` Hz) normalised and clamped the same way into `shape`, peak detection on the narrow band, beat list over the last 10 s, spectral update once per second when at least 5 s are buffered.
- BPM from peaks: median of inter-beat intervals after dropping those outside 0.6 to 1.6 times the median. Needs at least 3 clean intervals.
- Quality: `qPlace * (0.4 * qSnr + 0.35 * qAgree + 0.25 * qReg)`, times 0.4 during motion, times 1.25, clamped to 0 to 1. `qSnr` maps SNR 2 to 10 onto 0 to 1. `qAgree` is 1 when peak and spectral BPM agree within 4 bpm, 0 beyond 16. `qReg` is 1 at an interval coefficient of variation of 0.08, 0 at 0.33.
- Labels: `searching` under 6 s, `good` at 0.65 and above, `fair` at 0.4 and above, else `poor`. BPM is shown only for `fair` and `good`, smoothed by EMA (alpha 0.25) and rounded.

### Audio features

- Per 100 ms hop: dB of the mean-removed hop, spectrum of the last 1024 samples (Hann), low ratio over 50 to 500 Hz versus 50 to 4000 Hz, power-weighted centroid, and the highest normalized autocorrelation for lags of 26 to 134 samples (`floor(8000 / 300)` to `ceil(8000 / 60)`, pitch about 307 to 60 Hz).

### Event detector

```
CLOSED: score >= on  -> OPEN(start = t, lastAbove = t, peak = score)
OPEN:   score >= off -> lastAbove = t, peak = max(peak, score), meta = reduce(meta, frame)
        score <  off and t - lastAbove <= bridge -> stay OPEN
        score <  off and t - lastAbove >  bridge -> CLOSE
CLOSE:  d = lastAbove - start; emit if minDuration <= d <= maxDuration, else drop
```

### Clap counter, the third app

The real code is `examples/clap-counter/main.ts` (39 lines) with the demo source in `clap-source.ts`. Shape:

```ts
export const clapApp = defineApp<AudioBlock, ClapOut, ClapSummary>({
  id: 'clap-counter', name: 'Clap counter', sensor: 'mic',
  live: () => micSource({ sampleRate: 8000, blockSize: 800 }),   // 100 ms hops
  demo: () => clapSource(),
  pipeline: ({ recorder, emit }) => {
    const fx = new FeatureExtractor(8000, 1024);
    const floor = new RollingPercentile(600, 0.1);               // 60 s of hops
    const det = new EventDetector<number>(
      { on: 15, off: 10, minDuration: 0, maxDuration: 0.15, bridge: 0 }, reduce); // reduce keeps the highest centroid
    return {
      push(b) {
        const f = fx.push(b.t, b.samples);
        const excess = f.db - floor.value;                       // read before this hop joins the floor
        const ready = floor.length >= 20 && Number.isFinite(excess); // 2 s warm-up
        floor.push(f.db);
        count(det.push(b.t, ready ? excess : 0, { centroid: f.centroid }));
      },
      finish: () => count(det.flush()),
    };
  },
});
```

`count(e)` counts an event only when its highest hop centroid is above 1500 Hz, then updates `recorder.summary`, calls `recorder.event(e.start, 'clap', { peakDb })` and `emit({ claps, t })`. The full design is in `.kiro/specs/clap-counter/design.md`.

`clapSource()` (in the example, built on `ClapSynth` and `mulberry32`) is the seeded demo source, so the tests are deterministic. The default script puts 5 claps about 2.5 s apart (3.04, 5.55, 8.06, 10.52, 13.03 s of 15 s).

## Error handling

- `toSensorError` maps `NotAllowedError` and `SecurityError` to `'denied'`, `NotFoundError`, `OverconstrainedError` and `NotReadableError` to `'unavailable'`, and anything else to `'unknown'` with the browser message. A missing `getUserMedia` on an insecure page is `'insecure'`.
- `startSession` stops the source before rethrowing, so a failed start never leaves the camera light on.
- Signal functions do not throw on short input. `spectralPeak` returns `null` under 8 samples. `median` returns `NaN` on an empty list. `PulseEstimator` turns both into `bpm: null`.
- Storage falls back to `memoryStore()` when IndexedDB is missing or blocked. The app shows "Sessions will not be kept in this window" when `persistent` is false.

## Testing strategy

All tests run with `npm test` from `body-signal-kit/` and use deterministic fixtures. The `dsp-tests` hook runs them on every save under `engine/src/signal`, `engine/src/audio` or `engine/src/demo`.

| File | Covers | Fixture |
| --- | --- | --- |
| `filters.test.ts` | 3.1 to 3.6, `lowpass4`, `highpass4` | sines at 0.1, 1.2 and 10 Hz at 30 Hz; jittered timestamps from `mulberry32`; `lowpass4` and `highpass4` on sines and seeded gaussian noise at 100 Hz |
| `peaks-events.test.ts` | 3.7 to 3.10, `percentile` | 1.25 Hz wave with ripples; 1.1 Hz tone; scripted score sequences; seeded noise for `percentile` |
| `camera.test.ts` | 1.7 | synthetic RGBA buffers and seeded random pixels for `reduceRgba`; red, grey, dark and busy frames for `fingerCoverage` |
| `pulse.test.ts` | 4.1 to 4.7 | `PpgSynth` at 52, 72, 96, 130 bpm; 72 to 62 ramp; motion windows; uncovered lens |
| `audio.test.ts` | 5.1 to 5.4 | `NightSynth` segments with their `truth` times; WAV header parse |
| `examples/clap-counter/clap.test.ts` | 9.1 to 9.3 | `ClapSynth` claps and `NightSynth` snoring |

Not written yet: `app.test.ts` for 8.1 to 8.5 (fake `FrameSource` that pushes 10 frames; a source whose `start` rejects). `startSession` is exercised only indirectly, by the clap counter session tests. There is no mic decimator test either (see tasks).

Capture, wake lock and IndexedDB need a browser. They are checked in the Playwright walk of both demo modes and by hand on one Android and one iOS phone.
