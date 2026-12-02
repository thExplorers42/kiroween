import {
  defineApp, encodeWav, envelope, micSource, syntheticNightSource,
  type AudioBlock, type LocalStore,
} from '@bsk/engine';
import { NightDetector, summarise, type DetectorState, type NightEvent, type NightSummary } from './detector';

export interface WatchParams {
  store: LocalStore | null;
  /** Sample-night playback speed (night seconds per real second). */
  speed?: number;
  onProgress?: (t: number, duration: number) => void;
  onEnd?: () => void;
}

export interface LoggedEvent { id: string; event: NightEvent; clipKey?: string; wave?: number[] }

export type WatchOutput =
  | { type: 'state'; state: DetectorState }
  | { type: 'event'; entry: LoggedEvent };

export interface TapeSummary extends NightSummary {
  /** Wall-clock time (ms) that night-time 0 corresponds to. */
  clockStart: number;
  entries: LoggedEvent[];
  /** Loudness above the floor, max per 10 s window: [t, dB]. */
  level: [number, number][];
}

/** Sample-night tapes are stamped as if recorded from 01:47 last night. */
export function sampleClockStart(now = new Date()): number {
  const d = new Date(now); d.setHours(1, 47, 12, 0);
  if (d.getTime() > now.getTime()) d.setDate(d.getDate() - 1);
  return d.getTime();
}

/**
 * Night Watch on the body-signal engine: a microphone sensor at 8 kHz, the
 * NightDetector pipeline, and the synthetic sample night as the demo source.
 * Clips are encoded as WAV and stored in IndexedDB, keyed by session id.
 */
export const nightWatch = defineApp<AudioBlock, WatchOutput, TapeSummary, WatchParams>({
  id: 'night-watch',
  name: 'Night Watch',
  sensor: 'mic',
  wakeLock: true,
  live: () => micSource({ sampleRate: 8000, blockSize: 800 }),
  demo: (p) => syntheticNightSource({ speed: p.speed ?? 40, onProgress: p.onProgress, onEnd: p.onEnd }),
  pipeline: ({ emit, recorder, mode }, p) => {
    const entries: LoggedEvent[] = [];
    const level: [number, number][] = [];
    let winStart = 0, winMax = 0, lastT = 0;
    const pendingSaves: Promise<unknown>[] = [];
    const byEvent = new Map<NightEvent, LoggedEvent>();
    const det = new NightDetector({
      onEvent(e) {
        const entry: LoggedEvent = { id: `e${entries.length + 1}`, event: e };
        entries.push(entry); byEvent.set(e, entry);
        recorder.event(e.start, e.kind, e);
        emit({ type: 'event', entry });
      },
      onClip(c) {
        const entry = byEvent.get(c.event);
        if (!entry) return;
        entry.clipKey = `${recorder.id}/${c.id}`;
        entry.wave = Array.from(envelope(c.samples, 48), (v) => Math.round(v * 100) / 100);
        if (p.store) pendingSaves.push(p.store.putBlob(entry.clipKey, encodeWav(c.samples, 8000)).catch(() => undefined));
        emit({ type: 'event', entry });
      },
    });
    return {
      push(block) {
        const state = det.push(block.t, block.samples);
        lastT = block.t + block.samples.length / block.sampleRate;
        winMax = Math.max(winMax, state.db - state.floor);
        if (block.t - winStart >= 10) { level.push([Math.round(winStart), Math.round(Math.max(0, winMax))]); winStart = block.t; winMax = 0; }
        emit({ type: 'state', state });
      },
      async finish() {
        det.finish();
        await Promise.all(pendingSaves);
        const clockStart = mode === 'demo' ? sampleClockStart() : recorder.startedAt;
        recorder.summary = { ...summarise(det.log, lastT), clockStart, entries, level };
      },
    };
  },
});
