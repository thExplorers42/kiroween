# BSK-1 body-signal kit · `@bsk/engine`

Operating and reference manual, short form. The full manual, with block diagrams and the filter response, is [`manual/index.html`](manual/index.html). Open it in a browser. It needs no build and no network.

The BSK-1 is a small TypeScript library that turns a phone's camera and microphone into two measurement channels. The pulse channel reads blood-volume changes in a fingertip or face through the camera. The sound channel reads loudness and spectral features of a room through the microphone. All processing runs in the browser on the phone. The library has no runtime dependencies and contains no network code.

Instruments built on it:

| Instrument | Channel | Location |
|---|---|---|
| Second Heartbeat | Pulse, camera | [kiroween-second-heartbeat.vercel.app](https://kiroween-second-heartbeat.vercel.app), [`apps/second-heartbeat`](../apps/second-heartbeat) |
| Night Watch | Sound, microphone | [kiroween-night-watch.vercel.app](https://kiroween-night-watch.vercel.app), [`apps/night-watch`](../apps/night-watch) |
| Clap counter | Sound, microphone | [`examples/clap-counter`](../examples/clap-counter), 39 lines |

> **NOTE.** Accuracy figures come from synthetic test signals with known answers, not from comparison with clinical equipment. Instruments built on the BSK-1 report what they measured (a pulse estimate, a time and length of quiet) so a person can notice a pattern and talk it through with a doctor.

## 1. Specifications

| Characteristic | Specification |
|---|---|
| **Pulse channel** | |
| Sensor request | Rear camera with torch, or front camera with a region of interest. 640 × 480 at 30 fps, as ideal values. |
| Frame reduction | Region drawn into a 24 × 18 canvas. Mean R, G, B and luma standard deviation per frame. The image is not kept. |
| Processing rate | 30 Hz uniform grid, linear interpolation. Restarts after a gap over 0.5 s. |
| Pass band | 0.7 to 3.5 Hz at −3 dB, fourth-order Butterworth high-pass and low-pass. 42 to 210 bpm. |
| Stop band | −68 dB at 0.1 Hz, −52 dB at 10 Hz. |
| Rate accuracy | Within 3 bpm after 30 s on synthetic signals at 52, 72, 96 and 130 bpm. Not clinically measured. |
| Spectral estimate | Last 10 s, 2048-point FFT, 0.88 bpm per bin, updated once per second. |
| Warm-up | 6 s, label `searching`, `bpm: null`. |
| Gating | `bpm` is `null` unless the label is `fair` or `good`. Peak and spectral estimates must agree within 10 bpm. |
| **Sound channel** | |
| Sensor request | Mono. Echo cancellation, noise suppression and gain control off. |
| Decimation | AudioWorklet: two low-pass biquads at 3.6 kHz, linear-interpolation decimation to 8000 Hz. |
| Block | 800 samples, 100 ms. Block time is derived from the sample count. |
| Features per block | dBFS, low ratio 50 to 500 Hz over 50 to 4000 Hz, spectral centroid, periodicity for pitch 60 to 300 Hz. 1024-point Hann spectrum. |
| Clips | 16-bit mono PCM WAV, quiet clips raised by at most +24 dB. |
| **Runtime** | |
| Dependencies | None at run time. TypeScript and Vitest for development. Consumers import `src/index.ts` directly. |
| Storage | IndexedDB, stores `sessions` and `blobs`. In-memory fallback with `persistent: false`. |
| Wake lock | Screen Wake Lock, requested again when the page becomes visible. |
| Network | None. No `fetch`, `XMLHttpRequest`, `WebSocket` or `sendBeacon` in `src/`. |

## 2. Signal chains

```
PULSE CHANNEL
camera ─▶ cameraSource: ROI on 24×18 grid ─▶ CameraFrame {t,r,g,b,lumaStd}, ~30 Hz, jittered
                       │                              │
                       └─ fingerCoverage ─ placement  ▼
                                    │        PulseEstimator
                                    │          UniformResampler 30 Hz
                                    │          AC/DC, invert
                                    │          band-pass 0.7 to 3.5 Hz
                                    │          ├─ PeakDetector ── beat times
                                    │          └─ spectralPeak ── f, SNR (10 s)
                                    └────────▶ BPM + quality ─▶ PulseFrame ─▶ emit()

SOUND CHANNEL
mic ─▶ micSource worklet: LP 3.6 kHz, decimate ─▶ AudioBlock 800 @ 8 kHz ─┬─▶ AudioRing (clips)
                                                                          ▼
       FeatureExtractor: dB, lowRatio, centroid, periodicity per 100 ms
       RollingPercentile noise floor ─▶ dB above floor
       EventDetector: on / off hysteresis, bridge, min / max length
       ┄┄ Night Watch app code ┄┄ classify snore / breath / sound, check pauses
       SessionRecorder.event, AudioRing.slice ─▶ encodeWav ─▶ LocalStore.putBlob
```

The engine stops at features, noise floors and generic events. Snore and pause logic lives in `apps/night-watch/src/detector.ts`.

## 3. Quick start

```sh
npm install              # from body-signal-kit/
npm test                 # engine and clap counter tests
npm run dev:clap         # the clap counter in a browser
```

## 4. Building an instrument

An instrument is one `defineApp` object plus its user interface. The runtime opens the live sensor or the demo source, feeds every frame to your pipeline, holds a wake lock if asked, and returns a session record on stop. This is the complete clap counter, [`examples/clap-counter/main.ts`](../examples/clap-counter/main.ts):

```ts
import { defineApp, micSource, FeatureExtractor, RollingPercentile, EventDetector, type AudioBlock, type DetectedEvent } from '@bsk/engine';
import { clapSource } from './clap-source';

export interface ClapOut { claps: number; t: number }
export type ClapSummary = { claps: number };
const reduce = (acc: number | undefined, frame: unknown): number => {
  const c = (frame as { centroid: number }).centroid;
  return Math.max(acc ?? -Infinity, Number.isFinite(c) ? c : -Infinity);
};

export const clapApp = defineApp<AudioBlock, ClapOut, ClapSummary>({
  id: 'clap-counter',
  name: 'Clap counter',
  sensor: 'mic',
  live: () => micSource({ sampleRate: 8000, blockSize: 800 }),
  demo: () => clapSource(),
  pipeline: ({ recorder, emit }) => {
    const fx = new FeatureExtractor(8000, 1024);
    const floor = new RollingPercentile(600, 0.1);
    const det = new EventDetector<number>({ on: 15, off: 10, minDuration: 0, maxDuration: 0.15, bridge: 0 }, reduce);
    let claps = 0; recorder.summary = { claps };
    const count = (e: DetectedEvent<number> | null) => {
      if (!e || !(e.meta > 1500)) return;
      recorder.summary.claps = ++claps;
      recorder.event(e.start, 'clap', { peakDb: e.peak });
      emit({ claps, t: e.start });
    };
    return {
      push(b) {
        const f = fx.push(b.t, b.samples);
        const excess = f.db - floor.value; // read before this hop joins the floor
        const ready = floor.length >= 20 && Number.isFinite(excess);
        floor.push(f.db);
        count(det.push(b.t, ready ? excess : 0, { centroid: f.centroid }));
      },
      finish: () => count(det.flush()),
    };
  },
});
```

The floor is the 10th percentile of the last 60 s of loudness. A clap opens at 15 dB above it, must end within 150 ms, and must reach a spectral centroid above 1500 Hz.

Run it:

```ts
import { openLocalStore, SensorError, startSession } from '@bsk/engine';

let session;
try {
  session = await startSession(clapApp, 'live', undefined, { onOutput: render });
} catch (e) {
  if (!(e instanceof SensorError)) throw e;
  show(e.message);                       // e.code: 'denied' | 'unavailable' | 'insecure' | 'unknown'
  session = await startSession(clapApp, 'demo', undefined, { onOutput: render });
}
const record = await session.stop();     // repeat calls return the same promise
await (await openLocalStore('clap-counter')).putSession(record);
```

A live source that fails to start is stopped before `startSession` rejects, so the camera light never stays on.

## 5. Modules

All exports come from [`src/index.ts`](src/index.ts). Seconds and hertz throughout.

| Area | Exports |
|---|---|
| Capture | `FrameSource`, `CameraFrame`, `AudioBlock`, `SensorError`, `toSensorError`, `mediaAvailable`, `cameraSource`, `reduceRgba`, `fingerCoverage`, `micSource` |
| Filters | `Filter`, `Biquad` (`.lowpass`, `.highpass`), `Cascade`, `bandpass`, `lowpass4`, `highpass4`, `filterArray`, `detrend`, `Ema` |
| Timing | `UniformResampler(fs, maxGap = 0.5)` |
| Spectra | `fft`, `nextPow2`, `hann`, `powerSpectrum`, `spectralPeak(xs, fs, lo, hi, { size?, preferFundamental? })` |
| Peaks and events | `PeakDetector`, `findPeaks`, `median`, `percentile` (p 0 to 100), `EventDetector`, `RollingPercentile` (p 0 to 1) |
| Pulse | `PulseEstimator({ fs = 30, band = [0.7, 3.5], window = 10 })`, `PulseFrame`, `QualityLabel` |
| Audio | `FeatureExtractor(sampleRate = 8000, fftSize = 1024)`, `periodicity`, `AudioRing`, `encodeWav`, `envelope` |
| Demo | `mulberry32`, `gaussian`, `PpgSynth`, `syntheticPulseSource`, `NightSynth`, `syntheticNightSource`, `SAMPLE_NIGHT`, `scriptDuration` |
| Runtime | `defineApp`, `startSession`, `SessionRecorder`, `holdWakeLock` |
| Storage | `openLocalStore`, `memoryStore`, `newId` |

Signatures and one-line descriptions for each are in section 4 of the [manual](manual/index.html#s4).

## 6. Calibration and privacy

The BSK-1 has no factory calibration. It measures relative quantities, intensity over its own slow mean and loudness over the room's own floor, and it withholds numbers it cannot support. Pulse quality is `1.25 × qPlace × (0.4·qSnr + 0.35·qAgree + 0.25·qReg)`, multiplied by 0.4 during motion and capped at 0.35 when the two rate estimates disagree by more than 10 bpm. Labels: `searching` under 6 s, `good` at 0.65, `fair` at 0.4, else `poor`.

Camera frames are reduced to four numbers and discarded. Audio stays in memory unless an instrument saves a clip. Data goes only to IndexedDB on the phone. `clear()` deletes every session and clip.

## 7. Tests

```sh
npm -w @bsk/engine test
```

Every signal test runs the real code on a synthetic input with a known answer: tones inside and outside the band, `PpgSynth` at 52, 72, 96 and 130 bpm, a heart slowing from 72 to 62, motion, an uncovered lens, and `NightSynth` segments with their `truth` times. 26 engine tests in 4 files, plus 27 in `examples/clap-counter/clap.test.ts`.

The Kiro hook [`.kiro/hooks/dsp-tests.json`](../.kiro/hooks/dsp-tests.json) runs the engine suite after every save under `engine/src/signal`, `engine/src/audio`, `engine/src/demo` or `engine/test`, and sends failures back to the agent with the instruction not to loosen a tolerance. Conventions are in [`.kiro/steering/signal-processing.md`](../.kiro/steering/signal-processing.md).
