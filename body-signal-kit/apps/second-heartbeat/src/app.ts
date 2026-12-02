import {
  cameraSource, defineApp, fingerCoverage, PulseEstimator, syntheticPulseSource,
  type CameraFrame, type PulseFrame,
} from '@bsk/engine';
import { demoHeartRate } from './coach';
import type { StripExcerpt } from './paper';

export type Placement = 'finger' | 'face';

export interface HeartSummary extends Record<string, unknown> {
  before: number | null;
  after: number | null;
  timeInStep: number;
  steps: number;
  placement: Placement;
  /** The other heart's tempo when the paced phase began and ended (absent on older records). */
  phantomStart?: number | null;
  phantomEnd?: number | null;
  /** Short ink excerpts for the torn strip (absent on older records). */
  excerpt?: StripExcerpt;
}

/** Face mode reads the forehead/cheek area in the upper middle of a selfie frame. */
const FACE_ROI = { x: 0.35, y: 0.18, w: 0.3, h: 0.22 };

/**
 * Second Heartbeat on the body-signal engine: a camera sensor, the shared
 * PulseEstimator, and a demo source. The UI owns the exercise (coach.ts).
 */
export const secondHeartbeat = defineApp<CameraFrame, PulseFrame, HeartSummary, Placement>({
  id: 'second-heartbeat',
  name: 'Second Heartbeat',
  sensor: 'camera',
  live: (placement) => placement === 'finger'
    ? cameraSource({ facing: 'environment', torch: true })
    : cameraSource({ facing: 'user', roi: FACE_ROI }),
  demo: () => syntheticPulseSource({ seed: 2026, heartRate: demoHeartRate, motion: [[9, 1.6]] }),
  pipeline: ({ emit, recorder }, placement) => {
    const est = new PulseEstimator({ fs: 30, band: [0.7, 3.5], window: 10 });
    return {
      push(f) {
        // Fingertip: green carries the pulse but can clip under the torch; fall back to red.
        const value = placement === 'finger' && f.g < 8 ? f.r : f.g;
        const placementScore = placement === 'finger' ? fingerCoverage(f) : faceScore(f);
        for (const out of est.push({ t: f.t, value, placement: placementScore })) {
          if (out.bpm !== null) recorder.point('bpm', out.t, out.bpm, 1);
          recorder.point('quality', out.t, out.quality, 2);
          emit(out);
        }
      },
    };
  },
});

/** Face mode cannot check skin coverage; it only checks for usable light. */
function faceScore(f: CameraFrame): number {
  const lum = 0.299 * f.r + 0.587 * f.g + 0.114 * f.b;
  return lum > 50 && lum < 235 ? 0.75 : 0.2;
}
