/**
 * Small pure models for what the hero's pens write when there is no camera
 * pulse: the home screen's illustration and the breathe-along trace.
 */
import { breathAt, BREATH } from './coach';

/** The other heart's pulse shape s seconds after its beat (same physiology as the demo heart). */
export function phantomShape(s: number): number {
  if (s < 0) return 0;
  return Math.exp(-((s - 0.12) ** 2) / (2 * 0.06 ** 2)) + 0.4 * Math.exp(-((s - 0.42) ** 2) / (2 * 0.09 ** 2));
}

/** A beating heart whose tempo can change smoothly; phase integrates the rate. */
export class Beat {
  private phase = 0;
  private last: number | null = null;
  constructor(public bpm: number, phase0 = 0) { this.phase = phase0; }
  /** Advance to time t (s) and return the pulse shape value 0..1. */
  at(t: number): number {
    if (this.last !== null) this.phase += Math.max(0, Math.min(0.25, t - this.last)) * this.bpm / 60;
    this.last = t;
    return phantomShape((this.phase % 1) * 60 / this.bpm);
  }
  get fraction(): number { return this.phase % 1; }
  nudge(d: number): void { this.phase += d; }
}

/**
 * The home illustration: your heart eases from about 76 down toward the other
 * heart at 64 over 30 s, beats fall into step, then it drifts back up and the
 * story repeats. Illustrative only; it never shows a number.
 */
export function homeModel() {
  const you = new Beat(76, 0.3), other = new Beat(64, 0);
  return (now: number) => {
    const c = (now % 40) / 40;
    you.bpm = c < 0.75 ? 76 - 12 * smooth(c / 0.75) : 64 + 12 * smooth((c - 0.75) / 0.25);
    const a = you.at(now), b = other.at(now);
    if (Math.abs(you.bpm - other.bpm) < 3) {
      // in step: the other heart's beats line up under yours
      let d = you.fraction - other.fraction; if (d > 0.5) d -= 1; if (d < -0.5) d += 1;
      other.nudge(d * 0.03);
    }
    return { you: a * 0.95 - 0.1, other: b * 0.85 - 0.1 };
  };
}

/** Lung size 0..1 for breathing time t: eased up for 4 s, down for 6 s. */
export function lung(t: number): number {
  const b = breathAt(t);
  return b.inhale ? smooth(b.progress) : 1 - smooth(b.progress);
}

/** Completed slow breaths after t seconds of breathing (one breath = in + out). */
export function breathsDone(t: number): number {
  return Math.max(0, Math.floor(t / (BREATH.inhale + BREATH.exhale) + 1e-9));
}

export const smooth = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
