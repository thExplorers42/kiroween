# Design: second heartbeat

## Overview

The app is `definition.ts` (a `defineApp` call), a pure session machine, a pure phantom pacer, a breathing clock and Preact screens. All pulse math is the engine's `PulseEstimator`.

```
cameraSource / syntheticPulseSource
        │ CameraFrame {t,r,g,b,lumaStd}
        ▼
pipeline: placement = fingerCoverage(f) or facePlacement(f)
          PulseEstimator.push({ t, value: f.g, placement })
        │ PulseFrame {wave, beatAt, bpm, label, hints}
        ▼
SessionMachine.tick(frame)  ──► phase, secondsLeft, baseline/after stats
        │
PhantomPacer.tick(t, frame) ──► phantomBpm, inSync, syncSeconds, phantomWave
        │
BreathClock.at(tPaced)      ──► 'in' | 'out', progress 0..1
        ▼
ctx.emit(HeartbeatOut) ──► <App/> screens (PulseTrace, PhantomTrace, BreathRing, QualityBadge)
ctx.recorder.point('bpm', t, bpm) and event(t, 'phase' | 'sync' | 'phantom-step', ...)
```

## Interfaces

```ts
// definition.ts
export type Placement = 'finger' | 'face';
export interface HeartbeatParams { placement: Placement; flow: 'session' | 'check' }
export interface HeartbeatOut {
  pulse: PulseFrame;
  phase: Phase;
  secondsLeft: number;
  phantom: { bpm: number; wave: number; beatAt: number | null; inSync: boolean; syncSeconds: number } | null;
  breath: { step: 'in' | 'out'; progress: number } | null;
}
export interface HeartbeatSummary extends Record<string, unknown> {
  flow: 'session' | 'check';
  placement: Placement;
  completed: Phase[];
  interrupted: boolean;
  before: PhaseStat | null;
  after: PhaseStat | null;
  phantomStart: number | null;
  phantomEnd: number | null;
  syncSeconds: number;
}
export const heartbeatApp = defineApp<CameraFrame, HeartbeatOut, HeartbeatSummary, HeartbeatParams>({
  id: 'second-heartbeat',
  name: 'Second heartbeat',
  sensor: 'camera',
  live: (p) => cameraSource(p.placement === 'finger'
    ? { facing: 'environment', torch: true, roi: { x: 0.25, y: 0.25, w: 0.5, h: 0.5 } }
    : { facing: 'user', torch: false, roi: { x: 0.35, y: 0.12, w: 0.3, h: 0.12 } }),
  demo: () => syntheticPulseSource(DEMO_PULSE),       // see demo-modes spec
  pipeline: (ctx, p) => createHeartbeatPipeline(ctx, p),
});

// session.ts
export type Phase = 'placing' | 'baseline' | 'paced' | 'after' | 'done';
export interface PhaseStat { medianBpm: number | null; cleanSeconds: number; grade: QualityLabel }
export const PHASES = { settleS: 3, baselineS: 20, pacedS: 120, afterS: 20, checkS: 20, minCleanS: 10 } as const;
export class SessionMachine {
  constructor(flow: 'session' | 'check');
  tick(frame: PulseFrame): { phase: Phase; secondsLeft: number; changed: boolean };
  stat(phase: 'baseline' | 'after' | 'check'): PhaseStat;
  stop(): void;
}

// phantom.ts
export interface PhantomOptions { offsetBpm: 8; floorBpm: 48; syncToleranceBpm: 3; stepAfterS: 15; stepBpm: 3; maxDropBpm: 18; windowS: 10 }
export class PhantomPacer {
  constructor(baselineBpm: number | null, opts?: Partial<PhantomOptions>);
  readonly startBpm: number;
  tick(t: number, frame: PulseFrame): { bpm: number; wave: number; beatAt: number | null; inSync: boolean; syncSeconds: number; stepped: boolean };
}

// breath.ts
export const BREATH = { inS: 4, outS: 6 } as const;
export function breathAt(tSincePacedStart: number): { step: 'in' | 'out'; progress: number; cycle: number };

// face placement (forehead beta), pure
export function facePlacement(f: CameraFrame): number;
```

## Algorithms

### Session machine

- `placing`: wait for `label` in `fair | good` for 3 consecutive seconds. The 30 s "still no clear pulse" hint is a UI timer.
- `baseline` 20 s, `paced` 120 s, `after` 20 s, measured on frame time `t`, not wall clock, so demo and live behave the same.
- Per phase, collect non-null `bpm` values and count frames with `fair | good` labels. `cleanSeconds = cleanFrames / 30`. `medianBpm` is the median of collected values, or `null` when `cleanSeconds < 10`. `grade` is the most common label among frames in the phase.
- `check` flow is `placing` then a single 20 s phase.

### Phantom pacer

- Start tempo: `baseline === null ? 64 : max(48, round(baseline - 8))`. With a baseline of 72 the phantom starts at 64.
- Phantom waveform: a phase accumulator `phi += dt * bpm / 60`. The wave is the same two-Gaussian beat shape as `PpgSynth` (systolic peak at phase 0.15, smaller wave at 0.45), so the two traces look alike. `beatAt` fires when `phi` wraps.
- User tempo: mean of non-null `bpm` over the last 10 s. At 6 breaths a minute the heart rate swings up and down with each breath by several bpm. A 10 s mean covers one full cycle and removes that swing.
- In sync: `abs(userMean - phantomBpm) <= 3` and current label `fair | good`. `syncSeconds` counts whole seconds in sync. A run counter resets when sync breaks.
- Step-down: after 15 s run in sync, `phantomBpm = max(48, startBpm + 8 - 18, phantomBpm - 3)`, the run counter resets and a `phantom-step` event is recorded. Ease the displayed tempo over 3 s so the trace does not jump.
- After phase: phantom opacity fades to 0 over 2 s. Its tempo is frozen.

### Breathing clock

- Cycle 10 s: `in` for 4 s, `out` for 6 s. `progress` uses a sine ease so the ring speed matches a natural breath. 120 s gives 12 cycles exactly.

### Forehead placement

- `facePlacement = brightness * uniformity`, with `brightness = clamp01((luma - 50) / 60)` and falling again above 230, and `uniformity = clamp01(1 - (lumaStd - 15) / 30)`. Forehead mode requires label `good` before showing a number.

### Optional sound

- One `AudioContext`, created on the user's tap. Each phantom beat plays a 60 Hz sine with a 120 ms decay envelope at gain 0.15, plus a quieter second thump 180 ms later. No audio files.

## Screens

1. Intro: faint phantom trace, opening line, "Start", "Try the demo", "Just check my pulse", placement toggle, wellness line.
2. Permission explainer (one screen, one sentence on privacy).
3. Session: phase header with seconds left, user trace (off-white) over phantom trace (pale teal), large BPM or dash, quality badge with hint, breathing ring during `paced`, "In step" chip, "Stop" button.
4. Result: before and after card, seconds in step, phantom start and end, accuracy line, "Save" is automatic, "Again" and "History".
5. History and about, with "Delete everything" and the emergency line.

Mobile-first at 390 px. The BPM digits are at least 56 px. The ring sits in the thumb-free upper half, buttons in the bottom quarter.

## Error handling

- `SensorError('denied')`: "Camera access was not given. You can still try the demo." with "Try the demo" as the main button.
- `SensorError('unavailable')`: "No usable camera was found, or another app is using it."
- `SensorError('insecure')`: shown only on http preview builds.
- `torchSupported === false` in fingertip mode: the lamp hint from requirement 2.2, and the session continues.
- `visibilitychange` to hidden: stop the session, summary `interrupted: true`, result card shows completed phases only.
- Storage not persistent: one-line notice on the result card and history.

## Testing strategy

- `session.test.ts`: feed scripted `PulseFrame` sequences at 30 Hz. Check phase boundaries at 3, 23, 143 and 163 s; `medianBpm` null when only 9 s are clean; `check` flow timing.
- `phantom.test.ts`: baseline 72 gives start 64; baseline null gives 64; a user mean that holds at the phantom tempo for 15 s steps it down by 3; floor at baseline minus 18 and at 48; sync not counted when the label is `poor`.
- `breath.test.ts`: phase at 0, 3.9, 4.0, 9.9 and 120 s; 12 cycles in 120 s.
- End-to-end fixture: run `syntheticPulseSource`'s `PpgSynth` with the demo heart-rate curve through the real pipeline without timers. Expect baseline 72 within 3, after 66 within 3, phantom start 64, at least 30 s in step.
- Copy: the `health-copy-lint` hook on `copy.ts` and components.
- Playwright walk at 390 by 844 with `?demo=1`: screenshot intro, baseline, paced with ring, result; console has no errors; no network requests after load.
