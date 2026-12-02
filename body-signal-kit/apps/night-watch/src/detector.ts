import {
  AudioFeatures, AudioRing, EventDetector, FeatureExtractor, RollingPercentile, median,
} from '@bsk/engine';

/**
 * Night Watch detector: turns 100 ms audio hops into sleep-sound events.
 *
 * 1. Features per hop (loudness, low-band ratio, centroid, periodicity).
 * 2. Adaptive noise floor: 15th percentile of loudness over the last 60 s.
 * 3. Sound events: loudness 8 dB over the floor to open, 4.5 dB to stay open, 0.3-30 s.
 * 4. Each event is classed as snore (loud, low, buzzy), breath, or other sound.
 * 5. A possible breathing pause is a silence of 10 s or more that follows
 *    regular breathing sounds and ends with a recovery sound (snort or gasp)
 *    at least 6 dB louder than the breaths before it. This is conservative on
 *    purpose: pauses that end quietly are not flagged.
 */
export type SoundKind = 'snore' | 'breath' | 'sound';

export interface SoundEvent {
  kind: SoundKind;
  start: number;
  end: number;
  /** Loudest point, in dB above the noise floor. */
  peakExcess: number;
}

export interface PauseEvent {
  kind: 'pause';
  start: number;
  end: number;
  duration: number;
  /** Seconds between breaths before the pause (median). */
  breathInterval: number;
}

export type NightEvent = SoundEvent | PauseEvent;

export interface Clip { id: string; start: number; end: number; samples: Float32Array; event: NightEvent }

export interface DetectorOptions {
  sampleRate?: number;
  minPause?: number;
  /** Called when an event's audio clip is ready. */
  onClip?: (clip: Clip) => void;
  /** Called when an event is final. */
  onEvent?: (e: NightEvent) => void;
}

export interface DetectorState {
  t: number;
  db: number;
  floor: number;
  /** What the room sounds like right now. */
  now: 'settling' | 'quiet' | 'breathing' | 'snoring' | 'sound';
  /** Seconds since the last breath or snore was heard (only while breathing was regular). */
  silentFor: number;
}

interface Acc { n: number; low: number; per: number; cen: number; w: number }

export const THRESHOLDS = {
  on: 8, off: 4.5, minEvent: 0.3, maxEvent: 30,
  snore: { peakExcess: 12, lowRatio: 0.5, periodicity: 0.35, centroid: 900, minDur: 0.4, maxDur: 10 },
  pause: { min: 10, max: 120, priorBreaths: 4, priorWindow: 45, minInterval: 2, maxInterval: 9, endExcess: 12, recoveryLift: 6 },
} as const;

export class NightDetector {
  readonly sampleRate: number;
  private fx: FeatureExtractor;
  private floor = new RollingPercentile(600, 0.15);
  private events: EventDetector<Acc>;
  private ring: AudioRing;
  private breaths: { start: number; end: number; peak: number }[] = [];
  private pendingClips: { start: number; end: number; event: NightEvent; id: string }[] = [];
  private clipCount = { snore: 0, pause: 0, sound: 0 };
  private lastSnoreClipAt = -Infinity;
  private last: AudioFeatures | null = null;
  private recentKind: { kind: SoundKind; at: number } | null = null;
  private idSeq = 0;
  readonly log: NightEvent[] = [];

  constructor(private opts: DetectorOptions = {}) {
    this.sampleRate = opts.sampleRate ?? 8000;
    this.fx = new FeatureExtractor(this.sampleRate, 1024);
    this.ring = new AudioRing(this.sampleRate, 150);
    this.events = new EventDetector<Acc>(
      { on: THRESHOLDS.on, off: THRESHOLDS.off, minDuration: THRESHOLDS.minEvent, maxDuration: THRESHOLDS.maxEvent, bridge: 0.3 },
      (acc, frame) => {
        const f = frame as AudioFeatures & { excess: number };
        const w = Math.max(0.1, f.excess);
        const a = acc ?? { n: 0, low: 0, per: 0, cen: 0, w: 0 };
        return { n: a.n + 1, low: a.low + f.lowRatio * w, per: a.per + f.periodicity * w, cen: a.cen + f.centroid * w, w: a.w + w };
      },
    );
  }

  /** Feed one hop of audio (any length; 800 samples = 100 ms at 8 kHz). */
  push(t: number, hop: Float32Array): DetectorState {
    this.ring.push(hop);
    const f = this.fx.push(t, hop);
    this.last = f;
    this.floor.push(f.db);
    const settled = this.floor.length >= 50;
    const floor = this.floor.value;
    const excess = settled ? f.db - floor : 0;
    const done = this.events.push(t, excess, { ...f, excess });
    if (done && done.meta) this.onSound(done.start, done.end, done.peak, done.meta);
    this.flushClips();

    const lastBreath = this.breaths[this.breaths.length - 1];
    const regular = this.regularBefore(t) !== null;
    const silentFor = lastBreath && regular && !this.events.isOpen ? Math.max(0, t - lastBreath.end) : 0;
    let now: DetectorState['now'] = 'quiet';
    if (!settled) now = 'settling';
    else if (this.recentKind && t - this.recentKind.at < 6) now = this.recentKind.kind === 'snore' ? 'snoring' : this.recentKind.kind === 'breath' ? 'breathing' : 'sound';
    return { t, db: f.db, floor, now, silentFor };
  }

  /** Close open events at the end of a session and cut remaining clips. */
  finish(): void {
    const done = this.events.flush();
    if (done && done.meta) this.onSound(done.start, done.end, done.peak, done.meta);
    this.flushClips(true);
  }

  get features(): AudioFeatures | null { return this.last; }

  private onSound(start: number, end: number, peak: number, acc: Acc) {
    const dur = end - start;
    const low = acc.low / acc.w, per = acc.per / acc.w, cen = acc.cen / acc.w;
    const S = THRESHOLDS.snore;
    let kind: SoundKind = 'sound';
    if (peak >= S.peakExcess && low >= S.lowRatio && per >= S.periodicity && cen < S.centroid && dur >= S.minDur && dur <= S.maxDur) kind = 'snore';
    else if (dur >= 0.4 && dur <= 6 && cen < 2000) kind = 'breath';
    const ev: SoundEvent = { kind, start, end, peakExcess: round1(peak) };
    this.recentKind = { kind, at: end };

    // Possible breathing pause: a long silence after regular breathing, ended by a loud breath.
    const P = THRESHOLDS.pause;
    const prev = this.breaths[this.breaths.length - 1];
    if (prev && kind !== 'sound' || prev && kind === 'sound' && cen < 1500) {
      const gap = start - prev.end;
      const interval = this.regularBefore(prev.end);
      // The sound that ends the silence must be clearly louder than the breaths before it
      // (a snort or gasp). A normal breath after a quiet stretch is not flagged.
      const priorPeak = median(this.breaths.slice(-8).map((b) => b.peak));
      const recovery = peak >= P.endExcess && peak >= priorPeak + P.recoveryLift;
      if (gap >= (this.opts.minPause ?? P.min) && gap <= P.max && interval !== null && recovery) {
        const pause: PauseEvent = { kind: 'pause', start: prev.end, end: start, duration: round1(gap), breathInterval: round1(interval) };
        this.emit(pause);
        if (this.clipCount.pause < 60) {
          this.clipCount.pause++;
          this.queueClip(pause, prev.end - 8, end + 3);
        }
      }
    }

    if (kind === 'snore' || kind === 'breath') {
      this.breaths.push({ start, end, peak });
      if (this.breaths.length > 64) this.breaths.shift();
    } else {
      // Movement or other noise breaks the breathing rhythm; start over.
      this.breaths = [];
    }

    if (kind === 'breath') return; // too many to list; they feed the pause logic.
    this.emit(ev);
    if (kind === 'snore' && this.clipCount.snore < 40 && start - this.lastSnoreClipAt > 120) {
      this.clipCount.snore++; this.lastSnoreClipAt = start;
      this.queueClip(ev, start - 1.5, end + 1.5);
    } else if (kind === 'sound' && this.clipCount.sound < 20 && peak > 20) {
      this.clipCount.sound++;
      this.queueClip(ev, start - 1, end + 1);
    }
  }

  /** Median breath-to-breath interval if breathing in the window before t was regular, else null. */
  private regularBefore(t: number): number | null {
    const P = THRESHOLDS.pause;
    const recent = this.breaths.filter((b) => b.end <= t + 0.01 && b.start >= t - P.priorWindow);
    if (recent.length < P.priorBreaths) return null;
    const iv = recent.slice(1).map((b, i) => b.start - recent[i].start);
    const m = median(iv);
    return m >= P.minInterval && m <= P.maxInterval ? m : null;
  }

  private emit(e: NightEvent) { this.log.push(e); this.opts.onEvent?.(e); }

  private queueClip(event: NightEvent, start: number, end: number) {
    this.pendingClips.push({ start: Math.max(0, start), end, event, id: `c${++this.idSeq}` });
  }

  private flushClips(force = false) {
    const now = this.ring.time;
    this.pendingClips = this.pendingClips.filter((c) => {
      if (!force && now < c.end) return true;
      const samples = this.ring.slice(c.start, Math.min(c.end, now));
      if (samples.length > 0) this.opts.onClip?.({ id: c.id, start: c.start, end: Math.min(c.end, now), samples, event: c.event });
      return false;
    });
  }
}

function round1(x: number): number { return Math.round(x * 10) / 10; }

/** Night summary used by the morning report. */
export interface NightSummary {
  [key: string]: unknown;
  duration: number;
  snoreEvents: number;
  /** Minutes (clock minutes) with at least two snores. */
  snoreMinutes: number;
  pauses: number;
  longestPause: number;
  /** Possible pauses per hour of recording. Not an AHI. */
  pausesPerHour: number;
  loudestSnore: number;
}

export function summarise(events: NightEvent[], duration: number): NightSummary {
  const snores = events.filter((e): e is SoundEvent => e.kind === 'snore');
  const pauses = events.filter((e): e is PauseEvent => e.kind === 'pause');
  const perMinute = new Map<number, number>();
  for (const s of snores) { const m = Math.floor(s.start / 60); perMinute.set(m, (perMinute.get(m) ?? 0) + 1); }
  return {
    duration,
    snoreEvents: snores.length,
    snoreMinutes: [...perMinute.values()].filter((n) => n >= 2).length,
    pauses: pauses.length,
    longestPause: pauses.reduce((m, p) => Math.max(m, p.duration), 0),
    pausesPerHour: duration > 0 ? Math.round((pauses.length / (duration / 3600)) * 10) / 10 : 0,
    loudestSnore: snores.reduce((m, s) => Math.max(m, s.peakExcess), 0),
  };
}
