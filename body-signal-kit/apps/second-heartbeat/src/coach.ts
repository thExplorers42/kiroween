import { median, type PulseFrame } from '@bsk/engine';

/**
 * The session script and the phantom heart.
 *
 * baseline (20 s)  measure your resting pulse
 * paced   (120 s)  the phantom beats ~8 bpm below you; breathe 4 s in, 6 s out
 * after    (20 s)  breathe normally, measure again
 *
 * The phantom is a biofeedback pacer. While your pulse stays within 3 bpm of it
 * for 10 s it counts as "in step" and the phantom slows by 2 bpm, never more
 * than 14 bpm below your baseline and never below 50.
 */
export const SCRIPT = { baseline: 20, paced: 120, after: 20 } as const;
export const BREATH = { inhale: 4, exhale: 6 } as const;
export const SYNC = { within: 3, hold: 10, step: 2, maxDrop: 14, floor: 50, startBelow: 8 } as const;

export type Phase = 'baseline' | 'paced' | 'after' | 'done';

export interface Reading { bpm: number | null; samples: number; quality: 'good' | 'fair' | 'none' }

export interface CoachState {
  t: number;
  phase: Phase;
  /** 0..1 progress through the current phase. */
  progress: number;
  phaseLeft: number;
  phantomBpm: number | null;
  /** Phantom beat times (session seconds) since start, for drawing. */
  phantomBeats: number[];
  breath: { inhale: boolean; progress: number; secondsLeft: number } | null;
  gap: number | null;
  inStep: boolean;
  inStepFor: number;
  timeInStep: number;
  steps: number;
  before: Reading | null;
  after: Reading | null;
  /** Short line for the screen. */
  line: string;
}

export function breathAt(tPaced: number): { inhale: boolean; progress: number; secondsLeft: number } {
  const cycle = BREATH.inhale + BREATH.exhale;
  const c = ((tPaced % cycle) + cycle) % cycle;
  return c < BREATH.inhale
    ? { inhale: true, progress: c / BREATH.inhale, secondsLeft: Math.ceil(BREATH.inhale - c) }
    : { inhale: false, progress: (c - BREATH.inhale) / BREATH.exhale, secondsLeft: Math.ceil(cycle - c) };
}

export class Coach {
  private baselineVals: number[] = [];
  private afterVals: number[] = [];
  private phantom: number | null = null;
  private start: number | null = null;
  private phantomPhase = 0;
  private lastT = 0;
  private beats: number[] = [];
  private inStepFor = 0;
  private timeInStep = 0;
  private steps = 0;
  private lastUserBeat: number | null = null;
  private before: Reading | null = null;
  private after: Reading | null = null;
  state: CoachState;

  /**
   * `startAt`: where the other heart stopped last time. It picks up there when
   * that is a reachable target today (4 to 12 bpm below your before reading);
   * otherwise it starts 8 below as usual.
   */
  constructor(private opts: { startAt?: number | null } = {}) { this.state = this.compose(0, null); }

  /** Feed each pulse frame (session time t in seconds). */
  update(t: number, f: PulseFrame): CoachState {
    if (this.start === null) this.start = t;
    const s = t - this.start;
    const dt = Math.max(0, Math.min(0.2, s - this.lastT)); this.lastT = s;
    if (f.beatAt !== null) this.lastUserBeat = f.beatAt - this.start;
    const phase = phaseAt(s);

    if (phase === 'baseline' && f.bpm !== null && s > SCRIPT.baseline - 12) this.baselineVals.push(f.bpm);
    if (phase === 'paced' && this.phantom === null) {
      this.before = reading(this.baselineVals);
      const base = this.before.bpm ?? f.bpm ?? f.bpmRaw ?? 72;
      this.phantom = startTempo(base, this.opts.startAt ?? null);
    }
    if (phase === 'after' && f.bpm !== null && s > SCRIPT.baseline + SCRIPT.paced + 6) this.afterVals.push(f.bpm);
    if (phase === 'done' && !this.after) this.after = reading(this.afterVals);

    // Phantom heart: integrate its rate; when in step, pull its phase toward your beats.
    if (this.phantom !== null && phase !== 'done') {
      this.phantomPhase += dt * (this.phantom / 60);
      if (this.phantomPhase >= 1) { this.phantomPhase -= 1; this.beats.push(s); if (this.beats.length > 40) this.beats.shift(); }
      if (phase === 'paced' && f.bpm !== null) {
        const gap = f.bpm - this.phantom;
        if (Math.abs(gap) <= SYNC.within) {
          this.inStepFor += dt; this.timeInStep += dt;
          if (this.lastUserBeat !== null) {
            const since = (s - this.lastUserBeat) * (this.phantom / 60);
            const err = wrap(this.phantomPhase - since);
            this.phantomPhase -= err * 0.02;
          }
          const base = this.before?.bpm ?? this.phantom + SYNC.startBelow;
          if (this.inStepFor >= SYNC.hold && this.phantom - SYNC.step >= Math.max(SYNC.floor, base - SYNC.maxDrop)) {
            this.phantom -= SYNC.step; this.steps++; this.inStepFor = 0;
          }
        } else {
          this.inStepFor = Math.max(0, this.inStepFor - dt * 2);
        }
      }
    }
    this.state = this.compose(s, f);
    return this.state;
  }

  private compose(s: number, f: PulseFrame | null): CoachState {
    const phase = phaseAt(s);
    const { start, len } = bounds(phase);
    const bpm = f?.bpm ?? null;
    const gap = bpm !== null && this.phantom !== null ? bpm - this.phantom : null;
    const inStep = gap !== null && Math.abs(gap) <= SYNC.within && phase === 'paced';
    const breath = phase === 'paced' ? breathAt(s - SCRIPT.baseline) : null;
    return {
      t: s, phase,
      progress: len ? Math.min(1, (s - start) / len) : 1,
      phaseLeft: Math.max(0, Math.ceil(start + len - s)),
      phantomBpm: this.phantom,
      phantomBeats: this.beats,
      breath, gap, inStep,
      inStepFor: this.inStepFor, timeInStep: Math.round(this.timeInStep), steps: this.steps,
      before: this.before ?? (phase === 'baseline' ? null : reading(this.baselineVals)),
      after: this.after,
      line: lineFor(phase, gap, inStep, this.steps, f),
    };
  }
}

/** The other heart's first tempo for a before reading `base`. */
export function startTempo(base: number, startAt: number | null): number {
  const usual = Math.max(SYNC.floor, base - SYNC.startBelow);
  if (startAt === null || !Number.isFinite(startAt)) return usual;
  const lo = Math.max(SYNC.floor, base - 12), hi = base - 4;
  return lo > hi ? usual : Math.round(Math.min(hi, Math.max(lo, startAt)));
}

function phaseAt(s: number): Phase {
  if (s < SCRIPT.baseline) return 'baseline';
  if (s < SCRIPT.baseline + SCRIPT.paced) return 'paced';
  if (s < SCRIPT.baseline + SCRIPT.paced + SCRIPT.after) return 'after';
  return 'done';
}

function bounds(p: Phase): { start: number; len: number } {
  if (p === 'baseline') return { start: 0, len: SCRIPT.baseline };
  if (p === 'paced') return { start: SCRIPT.baseline, len: SCRIPT.paced };
  if (p === 'after') return { start: SCRIPT.baseline + SCRIPT.paced, len: SCRIPT.after };
  return { start: SCRIPT.baseline + SCRIPT.paced + SCRIPT.after, len: 0 };
}

function reading(vals: number[]): Reading {
  if (vals.length < 30) return { bpm: null, samples: vals.length, quality: 'none' };
  return { bpm: Math.round(median(vals)), samples: vals.length, quality: vals.length > 150 ? 'good' : 'fair' };
}

function wrap(x: number): number { return x - Math.round(x); }

function lineFor(phase: Phase, gap: number | null, inStep: boolean, steps: number, f: PulseFrame | null): string {
  if (phase === 'baseline') return f?.bpm ? 'Keep still. Listening to your heart.' : 'Finding your pulse.';
  if (phase === 'after') return 'Breathe normally now. One last listen.';
  if (phase === 'done') return 'Done.';
  if (gap === null) return 'Follow the breath. Your pulse will come back.';
  if (inStep) return steps ? 'In step. It slows again. Follow it down.' : 'In step. Stay with it.';
  if (gap > 0) return 'It beats slower than you. Let each out-breath run long.';
  return 'You are below it now. Keep breathing like this.';
}

/**
 * Demo heart: what a typical person's pulse does in this exercise. Resting 74,
 * easing toward ~63 during slow breathing, with breath-linked swings (heart rate
 * rises on the in-breath and falls on the out-breath), then settling at ~66.
 */
export function demoHeartRate(t: number): number {
  if (t < SCRIPT.baseline) return 74 + 1.2 * Math.sin(t * 0.9);
  const tp = t - SCRIPT.baseline;
  if (tp < SCRIPT.paced) {
    const settle = 74 - 11 * (1 - Math.exp(-tp / 40));
    const b = breathAt(tp);
    const rsa = b.inhale ? Math.sin(b.progress * Math.PI / 2) : Math.cos(b.progress * Math.PI / 2);
    return settle + 4 * (rsa - 0.5);
  }
  return 66 + Math.sin(t * 0.7);
}
