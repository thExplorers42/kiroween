# Design: night watch

## Overview

```
micSource (8 kHz, 800-sample blocks) / syntheticNightSource
        │ AudioBlock {t, samples}
        ▼
pipeline.push(block)
  ├─ ring.push(samples)                       AudioRing, 150 s
  ├─ f = fx.push(t, samples)                  FeatureExtractor(8000, 1024)
  ├─ floor.push(f.db); excess = f.db - floor.value     RollingPercentile(600, 0.1)
  ├─ snore = SnoreDetector.push(f, excess)    EventDetector on gated excess
  ├─ breath = BreathDetector.push(f, excess)  EventDetector on raw excess
  ├─ pause = PauseDetector.push(t, excess, breath)
  ├─ clips.schedule(event) ──► after +4 s ──► encodeWav ──► store.putBlob
  ├─ clockCheck(t)  (live only) ──► gap events
  └─ ctx.emit({ level, floor, latestEvent, counts })
        │
stop ─► pipeline.finish() ─► buildMorningReport(record) ─► recorder.summary ─► store.putSession
```

Detectors and the report builder are pure, so the sample night and vitest run the exact live code.

## Interfaces

```ts
// definition.ts
export interface NightParams { stopBangScore?: number | null }
export interface NightOut {
  t: number;              // seconds of audio processed
  levelDb: number;        // excess over floor, for the level meter
  floorDb: number;
  counts: { snores: number; pauses: number };
  latest: NightEvent | null;
  progress?: number;      // 0..1, sample night only
}
export const nightApp = defineApp<AudioBlock, NightOut, NightSummary, NightParams>({
  id: 'night-watch', name: 'Night watch', sensor: 'mic', wakeLock: true,
  live: () => micSource({ sampleRate: 8000, blockSize: 800 }),
  demo: () => syntheticNightSource({ script: SAMPLE_NIGHT, seed: 1031, speed: 40 }),
  pipeline: (ctx, p) => createNightPipeline(ctx, p),
});

// detectors.ts
export type NightEvent =
  | { kind: 'snore'; start: number; end: number; peakDb: number }
  | { kind: 'possible-pause'; start: number; end: number; lengthS: number; endPeakDb: number }
  | { kind: 'gap'; start: number; end: number };

export const THRESHOLDS = {
  floorWindowHops: 600, floorPercentile: 0.1,
  snore: { onDb: 10, offDb: 6, minS: 0.4, maxS: 4, bridgeS: 0.2, minLowRatio: 0.55, maxCentroidHz: 900, minPeriodicity: 0.3 },
  breath: { onDb: 6, offDb: 4, minS: 0.3, maxS: 4, bridgeS: 0.2 },
  rhythm: { windowS: 30, minEvents: 3, minIntervalS: 2, maxIntervalS: 10, maxCv: 0.35 },
  pause: { quietDb: 3, minS: 10, maxS: 120, loudDb: 15 },
} as const;

export class SnoreDetector { push(f: AudioFeatures, excessDb: number): NightEvent | null }
export class BreathDetector { push(f: AudioFeatures, excessDb: number): DetectedEvent | null; recentOnsets(t: number): number[] }
export class PauseDetector { push(t: number, excessDb: number, breath: DetectedEvent | null, rhythmic: boolean): NightEvent | null }
export function isRhythmic(onsets: number[], opts = THRESHOLDS.rhythm): boolean;

// clips.ts
export class ClipBudget {
  constructor(opts: { maxSnore: 40; perHourFirst: 3; maxPause: 60 });
  offer(e: NightEvent, hour: number): { keep: boolean; evictKey?: string };
}
export function cutClip(ring: AudioRing, e: NightEvent): { samples: Float32Array; shortened: boolean };

// report.ts
export interface NightSummary extends Record<string, unknown> {
  startedAtMs: number; endedAtMs: number; listeningS: number;
  snoreEvents: number; snoreMinutes: number;
  pauses: { start: number; lengthS: number }[];
  longestPauseS: number; pausesPerHour: number;
  hourly: { hourStartMs: number; snores: number; pauses: number; snoreMinutes: number }[];
  gaps: { start: number; end: number }[];
  stopBang: { score: number; band: 'low' | 'intermediate' | 'high'; source: 'link-out' | 'in-app' } | null;
}
export function buildMorningReport(record: SessionRecord<Record<string, unknown>>, startedAtMs: number, stopBang: NightSummary['stopBang']): NightSummary;

// stopbang.ts
export interface StopBangAnswers { snoring: boolean; tired: boolean; observed: boolean; pressure: boolean; bmiOver35: boolean; ageOver50: boolean; neckLarge: boolean; male: boolean }
export function scoreStopBang(a: StopBangAnswers): { score: number; band: 'low' | 'intermediate' | 'high' };
export function bandForScore(score: number): 'low' | 'intermediate' | 'high';
```

## Algorithms

### Features and floor

- One `FeatureExtractor.push` per 800-sample block: 100 ms hops, spectrum over the last 1024 samples (128 ms, 7.8 Hz per bin).
- Floor: `RollingPercentile(600, 0.15)`, the 15th percentile of block dB over 60 s. During the first 10 s the floor is not trusted and no events are recorded.
- `excess = f.db - floor.value`. All thresholds are in dB above the floor, so a quiet room and a noisy room behave alike.

### Snore detector

- Gate: `lowRatio >= 0.55 && centroid <= 900 && periodicity >= 0.3`. Score: `gate ? excess : 0`.
- `EventDetector({ on: 10, off: 6, minDuration: 0.4, maxDuration: 4, bridge: 0.2 })`.
- The synthetic snore has energy under 900 Hz and a 105 Hz voiced buzz. Breathing from `NightSynth` is filtered 250 to 1600 Hz with no pitch, so it fails the gate.

### Breathing and rhythm

- `EventDetector({ on: 6, off: 4, minDuration: 0.3, maxDuration: 4, bridge: 0.2 })` on the raw excess. Snores count as breathing sounds too.
- Rhythmic: in the last 30 s, at least 3 onsets with all intervals from 2 to 10 s and interval CV of 0.35 or less. `NightSynth` breathes with a 4.2 s period.

### Pause detector

```
IDLE:   on breath event end while rhythmic -> ARMED(lastBreathEnd = e.end)
ARMED:  excess >= 15 and t - lastBreathEnd >= 10 and t - lastBreathEnd <= 120
          -> emit possible-pause(start = lastBreathEnd, end = t); IDLE
        excess >= 3 and silence so far < 10 s     -> IDLE (it was a slow breath)
        excess in [6, 15) after >= 10 s of quiet   -> IDLE (quiet breathing resumed, not flagged)
        t - lastBreathEnd > 120                    -> IDLE (quiet stretch, not flagged)
```

Blocks between 3 and 6 dB after 10 s of quiet keep the detector armed, so a faint rustle does not end the pause, and it does not count as quiet either. Thresholds are tuned against `SAMPLE_NIGHT` truth and any change must keep the demo-modes fixture green.

### Snore minutes and hourly bins

- Snore minutes: whole minutes from session start that contain 3 or more snore events.
- Hourly bins by wall clock hour (`startedAtMs + t * 1000`), so the timeline lines up with the VHS clock.
- `pausesPerHour = pauses / (listeningS / 3600)`, shown rounded to a whole number and only when `listeningS >= 3600`. Below an hour, show the plain count.

### Clips

- `AudioRing(8000, 150)` holds 1.2 million floats, 4.8 MB.
- Snore clip: `[start - 1, end + 1]`, capped at 6 s, about 96 KB as 16-bit WAV.
- Pause clip, cut 4 s after the pause ends: `[start - 4, end + 4]`. If longer than 20 s, `[start - 4, start + 2]` and `[end - 2, end + 4]` joined by 0.4 s of zeros, `shortened: true`.
- Budget: per hour keep the first 3 snore clips. Beyond that keep the loudest by `peakDb`, up to 40 in total, evicting the quietest non-protected clip. All pause clips up to 60. Worst case about 40 x 96 KB + 60 x 320 KB, near 23 MB.
- Blob key `clip:<sessionId>:<eventIndex>`. The event in the recorder gets `data.clipKey` and `data.shortened`.

### Clock check (live only)

- Every 60 s of audio time, compare `Date.now() - startedAtMs` with `t * 1000`. If the wall clock is ahead by more than 5 s, record a `gap` event for the missing range and re-base. This catches a browser that suspended audio while the screen was locked.

### STOP-Bang

- Licensing: the questionnaire is the property of University Health Network (UHN). www.stopbang.ca says to email UHN for permission to use the survey, and offers express licence forms. Until permission is recorded, the app runs in link-out mode and never reproduces the question text.
- Link-out mode: a button opens `https://www.stopbang.ca/osa/screening.php` with `target="_blank" rel="noopener noreferrer"`. The user types the score back. `bandForScore`: 0 to 2 low, 3 to 4 intermediate, 5 to 8 high.
- In-app mode (flag on, permission recorded): 8 yes or no questions with the official wording. `scoreStopBang` sums them and applies the high-band rule: score 2 or more on S, T, O, P plus male, BMI over 35 or large neck.
- Attribution text from `health-copy.md` sits under the questions, under the score and on the printed summary.

## Screens

1. Intro, 2. Checklist, 3. Permission explainer, 4. Viewfinder, 5. Evidence tape, 6. Clip sheet, 7. `#/summary` printable, 8. STOP-Bang (link-out or in-app), 9. Tapes list and about. Layout and effects follow `found-footage-ui.md`.

## Error handling

- `SensorError('denied' | 'unavailable')`: message plus "Play sample night".
- Wake lock unsupported or lost: banner with the manual screen-timeout advice. `holdWakeLock` re-acquires on visibility.
- AudioContext suspended on resume: a full-screen "Tap to keep listening" button, since some browsers need a gesture.
- `putBlob` quota error: stop saving clips, keep counting events, and show "Storage is full. Events are still counted, but no more clips are saved."
- Memory store fallback: "Tapes will not be kept in this window."
- Page closed mid-night: clips already saved stay. On next open, a session with no record but saved clips shows as "Unfinished tape" with what is known.

## Testing strategy

- `detectors.test.ts` with `NightSynth` fixtures and its `truth` list:
  - A 180 s snoring segment yields snore events at about the 4.2 s breathing period, at least 30, all inside snoring truth ranges.
  - A 150 s breathing segment yields 0 snore events.
  - `SAMPLE_NIGHT` yields exactly 3 possible pauses, with starts within 1.5 s of truth and lengths within 2 s of 21, 27 and 14 s.
  - The 40 s `quiet` segment, which follows breathing and ends with breathing rather than a loud sound, yields no pause.
  - A synthetic 9 s gap ending in a gasp yields no pause. A 130 s gap yields no pause.
- `clips.test.ts`: clip ranges, the shortened join, budget eviction order.
- `report.test.ts`: snore minutes, hourly bins across a midnight boundary, pauses per hour hidden under one hour.
- `stopbang.test.ts`: band edges at 2, 3, 4, 5; the high-band rule for score 3 with 2 STOP answers and male.
- Copy: `health-copy-lint` hook on every save of `copy.ts` and components.
- Playwright walk at 390 by 844 with `?demo=1`: sample night runs to the end, 3 pauses in the log, a clip plays, `#/summary` renders on one page in print emulation, no console errors, no network requests after load.
