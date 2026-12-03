import {
  holdWakeLock, micSource, newId, SensorError, syntheticNightSource, toSensorError,
  type AudioBlock, type FrameSource, type LocalStore, type WakeLockHandle,
} from '@bsk/engine';
import { NightPipeline, type LoggedEvent, type Tape } from '../app';
import type { DetectorState } from '../detector';
import { finalizeRecovered, GapTracker, isAbandoned, type Gap } from './recovery';

/**
 * One night's recording, kept outside the UI so it survives navigation inside the app.
 * - Maps audio time to the night timeline (GapTracker) so a locked screen shows up as a gap.
 * - Restarts the microphone if blocks stop arriving while the page is visible.
 * - Saves a checkpoint every 30 s so a reload or a closed tab loses at most that.
 * - `?debug=1` feeds the synthetic night at 60x through the same path, for end-to-end tests.
 */
export interface RecSnapshot {
  id: string;
  phase: 'recording' | 'stopping';
  startedAt: number;
  /** Seconds on the night timeline (gaps included). */
  nightT: number;
  now: DetectorState['now'];
  /** Loudness above the room, one value per half second, newest last. */
  levels: number[];
  snores: number;
  pauses: number;
  recent: LoggedEvent[];
  wake: 'checking' | 'on' | 'off' | 'unsupported';
  gaps: Gap[];
  /** The latest gap the user has not dismissed. */
  notice: Gap | null;
  micTrouble: boolean;
  debug: boolean;
  persistent: boolean;
}

const CHECKPOINT_MS = 30_000;
const LEVELS = 120;
let current: Recording | null = null;

export const activeRecording = (): Recording | null => current;
(globalThis as Record<string, unknown>).__nwRec = () => current;

export function debugMode(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('debug');
    if (q !== null) sessionStorage.setItem('nw-debug', q === '0' ? '' : '1');
    return sessionStorage.getItem('nw-debug') === '1';
  } catch { return false; }
}

export class Recording {
  snap: RecSnapshot;
  private listeners = new Set<() => void>();
  private pipe: NightPipeline;
  private gaps = new GapTracker({ minGap: 8 });
  private source: FrameSource<AudioBlock> | null = null;
  private wake: WakeLockHandle | null = null;
  private audioBase = 0;
  private sourceT = 0;
  private lastBlockAt = Date.now();
  private timers: ReturnType<typeof setInterval>[] = [];
  private emitTimer: ReturnType<typeof setTimeout> | null = null;
  private saving: Promise<void> | null = null;
  private levelMax = 0;
  private levelBlocks = 0;
  private restarting = false;

  private constructor(private store: LocalStore | null, readonly debug: boolean) {
    const id = newId('night-watch-');
    this.pipe = new NightPipeline({ sessionId: id, store, onEvent: (e) => this.onEvent(e) });
    this.snap = {
      id, phase: 'recording', startedAt: Date.now(), nightT: 0, now: 'settling', levels: [],
      snores: 0, pauses: 0, recent: [], wake: 'checking', gaps: [], notice: null, micTrouble: false,
      debug, persistent: store?.persistent ?? false,
    };
  }

  /** Start listening. Throws SensorError (denied, unavailable, insecure) before anything is saved. */
  static async start(store: LocalStore | null): Promise<Recording> {
    if (current) return current;
    const rec = new Recording(store, debugMode());
    await rec.openSource();
    rec.snap.startedAt = Date.now();
    current = rec;
    rec.wake = await holdWakeLock((on) => rec.set({ wake: on ? 'on' : 'off' }));
    if (!rec.wake.supported) rec.set({ wake: 'unsupported' });
    rec.timers.push(setInterval(() => void rec.checkpoint(), rec.debug ? 3000 : CHECKPOINT_MS));
    rec.timers.push(setInterval(() => rec.watchdog(), 2000));
    addEventListener('pagehide', rec.onHide);
    document.addEventListener('visibilitychange', rec.onHide);
    void rec.checkpoint();
    return rec;
  }

  subscribe(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  dismissNotice(): void { this.set({ notice: null }); }

  /** Stop, save and return the finished tape (null when nothing was recorded). */
  async stop(): Promise<Tape | null> {
    if (this.snap.phase === 'stopping') return null;
    this.set({ phase: 'stopping' });
    this.teardown();
    await this.saving;
    const summary = await this.pipe.finish(this.snap.startedAt, this.gaps.gaps);
    const store = this.store;
    current = null;
    if (!(summary.duration >= 1)) {
      await store?.deleteSession(this.snap.id).catch(() => undefined);
      await store?.deleteBlobs(this.snap.id).catch(() => undefined);
      return null;
    }
    const tape: Tape = {
      id: this.snap.id, app: 'night-watch', mode: 'live',
      startedAt: this.snap.startedAt, endedAt: this.snap.startedAt + summary.duration * 1000, summary,
    };
    await store?.putSession(tape).catch(() => undefined);
    return tape;
  }

  private teardown() {
    this.timers.forEach(clearInterval); this.timers = [];
    removeEventListener('pagehide', this.onHide);
    document.removeEventListener('visibilitychange', this.onHide);
    this.source?.stop(); this.source = null;
    void this.wake?.release();
  }

  private async openSource() {
    const src: FrameSource<AudioBlock> = this.debug
      ? syntheticNightSource({ speed: 60 })
      : micSource({ sampleRate: 8000, blockSize: 800 });
    this.sourceT = 0;
    try {
      await src.start((b) => this.onBlock(b));
    } catch (e) {
      src.stop();
      throw e instanceof SensorError ? e : toSensorError(e, 'microphone');
    }
    this.source = src;
    this.lastBlockAt = Date.now();
  }

  private onBlock(b: AudioBlock) {
    this.lastBlockAt = Date.now();
    const audioT = this.audioBase + b.t;
    this.sourceT = b.t + b.samples.length / b.sampleRate;
    const nightT = this.debug ? audioT : this.gaps.map(audioT, (Date.now() - this.snap.startedAt) / 1000);
    const st = this.pipe.push(audioT, nightT, b.samples);
    this.levelMax = Math.max(this.levelMax, st.db - st.floor);
    if (++this.levelBlocks >= 5) {
      const levels = this.snap.levels.length >= LEVELS ? this.snap.levels.slice(1) : this.snap.levels.slice();
      levels.push(Math.max(0, Math.round(this.levelMax)));
      this.snap.levels = levels;
      this.levelMax = 0; this.levelBlocks = 0;
    }
    const gaps = this.gaps.gaps;
    const newGap = gaps.length > this.snap.gaps.length ? gaps[gaps.length - 1] : null;
    this.snap.nightT = this.pipe.nightT;
    this.snap.now = st.now;
    if (newGap) {
      this.snap.gaps = [...gaps];
      if (newGap.dur >= 30) this.snap.notice = newGap;
      void this.checkpoint();
    }
    this.schedule();
  }

  private onEvent(e: LoggedEvent) {
    const entries = this.pipe.entries;
    this.snap.snores = entries.filter((x) => x.event.kind === 'snore').length;
    this.snap.pauses = entries.filter((x) => x.event.kind === 'pause').length;
    this.snap.recent = entries.filter((x) => x.event.kind === 'pause' || x.clipKey).slice(-4).reverse();
    if (e.event.kind === 'pause') void this.checkpoint();
    this.schedule();
  }

  /** Restart the mic when blocks stop while the page is visible (iOS interruptions, a lost device). */
  private watchdog() {
    if (this.debug || this.restarting || document.visibilityState !== 'visible') return;
    if (Date.now() - this.lastBlockAt < 4000) { if (this.snap.micTrouble) this.set({ micTrouble: false }); return; }
    this.restarting = true;
    this.audioBase += this.sourceT;
    this.source?.stop(); this.source = null;
    this.openSource()
      .then(() => this.set({ micTrouble: false }))
      .catch(() => this.set({ micTrouble: true }))
      .finally(() => { this.restarting = false; });
  }

  private onHide = () => {
    if (document.visibilityState === 'hidden') void this.checkpoint();
  };

  private checkpoint(): Promise<void> {
    if (!this.store || this.snap.phase !== 'recording') return Promise.resolve();
    if (this.saving) return this.saving;
    const now = Date.now();
    const summary = { ...this.pipe.snapshot(this.snap.startedAt, this.gaps.gaps), status: 'recording' as const, savedAt: now };
    const tape: Tape = { id: this.snap.id, app: 'night-watch', mode: 'live', startedAt: this.snap.startedAt, endedAt: now, summary };
    this.saving = this.store.putSession(tape).catch(() => undefined).finally(() => { this.saving = null; });
    return this.saving;
  }

  private set(p: Partial<RecSnapshot>) { Object.assign(this.snap, p); this.emitNow(); }

  private schedule() {
    if (this.emitTimer) return;
    this.emitTimer = setTimeout(() => { this.emitTimer = null; this.emitNow(); }, 250);
  }

  private emitNow() {
    this.snap = { ...this.snap };
    this.listeners.forEach((fn) => fn());
  }
}

/** On app start: any night still marked as recording was cut off (reload, closed tab). Finish it. */
export async function recoverAbandoned(store: LocalStore): Promise<Tape[]> {
  const all = await store.listSessions<Tape['summary']>('night-watch').catch(() => [] as Tape[]);
  const out: Tape[] = [];
  for (const t of all as Tape[]) {
    if (current?.snap.id === t.id) continue;
    if (!isAbandoned(t.summary, Date.now(), -1)) continue;
    if (!(t.summary.duration >= 1)) {
      await store.deleteSession(t.id).catch(() => undefined);
      await store.deleteBlobs(t.id).catch(() => undefined);
      continue;
    }
    const fixed = finalizeRecovered(t) as Tape;
    await store.putSession(fixed).catch(() => undefined);
    out.push(fixed);
  }
  return out;
}
