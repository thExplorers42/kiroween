import {
  defineApp, encodeWav, envelope, micSource, syntheticNightSource,
  type AudioBlock, type LocalStore, type StoredSession,
} from '@bsk/engine';
import { NightDetector, summarise, type DetectorState, type NightEvent, type NightSummary } from './detector';
import { SpectrumAccumulator, WaveAccumulator, type Spec, type Wave } from './night/series';
import type { Gap } from './night/recovery';

export interface LoggedEvent {
  id: string;
  /** Event with times on the night timeline (seconds since the recording started, gaps included). */
  event: NightEvent;
  clipKey?: string;
  /** Night-timeline span of the kept clip. */
  clipStart?: number;
  clipEnd?: number;
  wave?: number[];
}

export interface TapeSummary extends NightSummary {
  /** Wall-clock time (ms) that night-time 0 corresponds to. */
  clockStart: number;
  entries: LoggedEvent[];
  /** Loudness above the floor, max per 10 s window: [t, dB]. */
  level: [number, number][];
  /** The night drawn from its own sound (tapes from v2 on). */
  spec?: Spec;
  wave?: Wave;
  /** Stretches where no audio arrived (locked screen, closed tab). */
  gaps?: Gap[];
  /** 'recording' while a checkpoint of a running night; 'done' when finished. */
  status?: 'recording' | 'done';
  savedAt?: number;
  /** Finished from a checkpoint after the page closed mid-recording. */
  recovered?: boolean;
  /** The bundled sample night. */
  sample?: boolean;
}

export type Tape = StoredSession<TapeSummary>;

/**
 * Everything one night needs while it runs: the detector on the audio timeline, plus the
 * spectrogram, waveform and level series on the night timeline (audio time + time missed).
 * Clips are encoded as WAV and stored under `<sessionId>/<clipId>`.
 */
export class NightPipeline {
  readonly entries: LoggedEvent[] = [];
  readonly level: [number, number][] = [];
  readonly spec = new SpectrumAccumulator();
  readonly wave = new WaveAccumulator();
  readonly det: NightDetector;
  private byEvent = new Map<NightEvent, LoggedEvent>();
  private pendingSaves: Promise<unknown>[] = [];
  private winStart = 0;
  private winMax = 0;
  private offset = 0;
  nightT = 0;

  constructor(private opts: {
    sessionId: string;
    store: LocalStore | null;
    onEvent?: (entry: LoggedEvent) => void;
  }) {
    this.det = new NightDetector({
      onEvent: (e) => {
        const shifted = { ...e, start: round1(e.start + this.offset), end: round1(e.end + this.offset) } as NightEvent;
        const entry: LoggedEvent = { id: `e${this.entries.length + 1}`, event: shifted };
        this.entries.push(entry); this.byEvent.set(e, entry);
        this.opts.onEvent?.(entry);
      },
      onClip: (c) => {
        const entry = this.byEvent.get(c.event);
        if (!entry) return;
        entry.clipKey = `${this.opts.sessionId}/${c.id}`;
        entry.clipStart = round1(c.start + this.offset);
        entry.clipEnd = round1(c.end + this.offset);
        entry.wave = Array.from(envelope(c.samples, 48), (v) => Math.round(v * 100) / 100);
        const store = this.opts.store;
        if (store) this.pendingSaves.push(store.putBlob(entry.clipKey, encodeWav(c.samples, 8000)).catch(() => undefined));
        this.opts.onEvent?.(entry);
      },
    });
  }

  /** Feed one block: `audioT` is continuous audio time, `nightT` the same moment on the night timeline. */
  push(audioT: number, nightT: number, samples: Float32Array): DetectorState {
    this.offset = nightT - audioT;
    const state = this.det.push(audioT, samples);
    this.spec.push(nightT, samples);
    this.wave.push(nightT, samples);
    this.nightT = nightT + samples.length / 8000;
    const excess = Math.max(0, state.db - state.floor);
    if (nightT - this.winStart >= 10) {
      this.level.push([Math.round(this.winStart), Math.round(this.winMax)]);
      // A jump (gap) starts a fresh window at the new time.
      this.winStart = nightT - this.winStart >= 20 ? Math.floor(nightT) : nightT;
      this.winMax = 0;
    }
    this.winMax = Math.max(this.winMax, excess);
    return state;
  }

  /** The night so far, as a summary (used for checkpoints and at the end). */
  snapshot(clockStart: number, gaps: Gap[] = []): TapeSummary {
    return {
      ...summarise(this.entries.map((e) => e.event), this.nightT),
      clockStart, entries: this.entries, level: [...this.level],
      spec: this.spec.toJSON(), wave: this.wave.toJSON(), gaps: [...gaps],
    };
  }

  async finish(clockStart: number, gaps: Gap[] = []): Promise<TapeSummary> {
    this.det.finish();
    await Promise.all(this.pendingSaves);
    return { ...this.snapshot(clockStart, gaps), status: 'done' };
  }
}

function round1(x: number): number { return Math.round(x * 10) / 10; }

export interface WatchParams { store: LocalStore | null; speed?: number }

/**
 * Night Watch as an engine app definition: a microphone at 8 kHz, the NightPipeline, and the
 * synthetic night as the demo source. The recording screen drives the same pieces through
 * `src/night/session.ts` so it can restart the mic and account for missed time.
 */
export const nightWatch = defineApp<AudioBlock, LoggedEvent, TapeSummary, WatchParams>({
  id: 'night-watch',
  name: 'Night Watch',
  sensor: 'mic',
  wakeLock: true,
  live: () => micSource({ sampleRate: 8000, blockSize: 800 }),
  demo: (p) => syntheticNightSource({ speed: p.speed ?? 60 }),
  pipeline: ({ emit, recorder }, p) => {
    const pipe = new NightPipeline({ sessionId: recorder.id, store: p.store, onEvent: emit });
    return {
      push(block) { pipe.push(block.t, block.t, block.samples); },
      async finish() { recorder.summary = await pipe.finish(recorder.startedAt); },
    };
  },
});
