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
