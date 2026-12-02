import type { QualityLabel } from '@bsk/engine';
import { BREATH, SCRIPT, SYNC, type Phase } from './coach';

/**
 * The chart recorder's paper, as data. Pure: no DOM, no canvas.
 *
 * Ink is stored in paper coordinates (millimetres of paper fed since the start),
 * so when the paper speeds up on the in-breath the beats really do stretch out.
 */
export const PAPER = {
  /** Feed speed outside the paced phase, mm per second. */
  mmPerS: 12.5,
  /** Speed factor while breathing in / out. */
  inhale: 1.6,
  exhale: 0.75,
  /** Smoothstep ramp at each change, seconds. */
  rampS: 0.6,
  /** CSS pixels per millimetre of paper on screen. */
  pxPerMm: 4,
  /** Pen 2's baseline sits this far from pen 1's when the gap is wide. */
  maxSepMm: 14,
  /** How much paper to keep behind the pen. */
  keepMm: 400,
} as const;

const smooth = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };

/**
 * Paper speed factor for the paced phase: a plateau per breath phase with a short
 * ramp, so the dial reads IN for the whole in-breath (never a sine pulse).
 */
export function breathSpeed(tPaced: number): number {
  const cycle = BREATH.inhale + BREATH.exhale;
  const c = ((tPaced % cycle) + cycle) % cycle;
  if (c < BREATH.inhale) {
    // the first cycle starts from rest speed, later ones from the out-breath speed
    const from = tPaced < PAPER.rampS ? 1 : PAPER.exhale;
    return from + (PAPER.inhale - from) * smooth(c / PAPER.rampS);
  }
  return PAPER.inhale + (PAPER.exhale - PAPER.inhale) * smooth((c - BREATH.inhale) / PAPER.rampS);
}

/** Speed factor for any phase. `tPaced` is seconds since the paced phase began (may be negative). */
export function speedFactor(phase: Phase, tPaced: number): number {
  if (phase === 'paced') return breathSpeed(tPaced);
  if (phase === 'after') {
    // ease back to rest speed from wherever the last breath left the paper
    const from = breathSpeed(SCRIPT.paced - 1e-6);
    const since = tPaced - SCRIPT.paced;
    return from + (1 - from) * smooth(since / PAPER.rampS);
  }
  return 1;
}

/** 0..1 position of the speed-dial needle, 0 = OUT (slow), 1 = IN (fast). */
export function dialPosition(factor: number): number {
  return Math.max(0, Math.min(1, (factor - PAPER.exhale) / (PAPER.inhale - PAPER.exhale)));
}

/** Pen contact from the estimator's quality label: 1 down, 0.5 light (skips), 0 lifted. */
export type Contact = 0 | 0.5 | 1;
export function contactOf(label: QualityLabel): Contact {
  return label === 'good' ? 1 : label === 'fair' ? 0.5 : 0;
}

/** Pen 2's separation from pen 1, 0..1 (times maxSepMm): 0 when within the sync window. */
export function separationFor(gap: number | null): number {
  if (gap === null) return 1;
  return Math.max(0, Math.min(1, (Math.abs(gap) - SYNC.within + 0.5) / 6));
}

/** The other heart's pulse shape s seconds after its beat (same physiology as the demo heart). */
export function phantomShape(s: number): number {
  if (s < 0) return 0;
  return Math.exp(-((s - 0.12) ** 2) / (2 * 0.06 ** 2)) + 0.4 * Math.exp(-((s - 0.42) ** 2) / (2 * 0.09 ** 2));
}

export interface InkPoint { p: number; v: number; c: Contact }
export interface OtherPoint { p: number; v: number; sep: number; alpha: number }
export type MarkKind = 'sec' | 'in' | 'out' | 'stamp';
export interface Mark { p: number; kind: MarkKind; text?: string }

/** The written paper: two pens, timing marks and printed stamps. */
export class Tape {
  paper = 0;
  you: InkPoint[] = [];
  other: OtherPoint[] = [];
  marks: Mark[] = [];

  advance(dt: number, factor: number): void { this.paper += Math.max(0, dt) * PAPER.mmPerS * factor; }
  writeYou(v: number, c: Contact): void { this.you.push({ p: this.paper, v, c }); }
  writeOther(v: number, sep: number, alpha: number): void { this.other.push({ p: this.paper, v, sep, alpha }); }
  /** Paper position where the little printer head is free again. */
  private printerFreeAt = -Infinity;
  /**
   * Add a mark at the pen. Stamps queue like a real printer head: a stamp that
   * would overprint the previous one is printed a little further along the paper.
   */
  mark(kind: MarkKind, text?: string): void {
    if (kind !== 'stamp' || !text) { this.marks.push({ p: this.paper, kind, text }); return; }
    const p = Math.max(this.paper, this.printerFreeAt);
    this.marks.push({ p, kind, text });
    this.printerFreeAt = p + text.length * 1.75 + 4; // about 7 px per character at 4 px/mm, plus a gap
  }

  /** Drop ink that has scrolled far out of view. */
  trim(): void {
    const min = this.paper - PAPER.keepMm;
    const cut = <T extends { p: number }>(a: T[]) => { let i = 0; while (i < a.length && a[i].p < min) i++; if (i > 64) a.splice(0, i); };
    cut(this.you); cut(this.other); cut(this.marks);
  }
}

/** Pre-printed breath bands on the paper ahead of the pen: [{from, to, inhale}] in paper mm. */
export function bandsAhead(paperNow: number, tPaced: number, seconds: number): { from: number; to: number; inhale: boolean }[] {
  const out: { from: number; to: number; inhale: boolean }[] = [];
  const cycle = BREATH.inhale + BREATH.exhale;
  const inh = (t: number) => (((t % cycle) + cycle) % cycle) < BREATH.inhale;
  let t = tPaced, p = paperNow, from = p, cur = inh(t);
  const dt = 0.05;
  for (let i = 0; i < seconds / dt; i++) {
    t += dt; p += dt * PAPER.mmPerS * breathSpeed(t);
    const now = inh(t);
    if (now !== cur || t >= SCRIPT.paced) { out.push({ from, to: p, inhale: cur }); from = p; cur = now; if (t >= SCRIPT.paced) break; }
  }
  if (p > from) out.push({ from, to: p, inhale: cur });
  return out;
}

/* ------------------------------------------------------------ excerpts for the torn strip */

/**
 * A few seconds of each pen kept with the saved session so the result can be
 * printed as a torn-off strip. Values are rounded to 2 decimals; `null` is a
 * pen lift (poor signal) and must be drawn as a gap.
 */
export interface StripExcerpt {
  /** Samples per second. */
  fs: number;
  /** Last 4 s of the before phase, pen 1. */
  before: (number | null)[];
  /** Last 4 s of the paced phase, pen 1 and pen 2. */
  paced: (number | null)[];
  pacedOther: number[];
  /** Last 4 s of the after phase, pen 1. */
  after: (number | null)[];
}

export const EXCERPT_S = 4;

/** Rolling 4 s buffer of one pen. */
export class ExcerptBuffer {
  private vals: (number | null)[] = [];
  constructor(private fs = 30) {}
  push(v: number | null): void {
    this.vals.push(v === null || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);
    const max = this.fs * EXCERPT_S;
    if (this.vals.length > max) this.vals.splice(0, this.vals.length - max);
  }
  /** The buffer, or [] when it holds too little clean signal to be worth printing. */
  take(): (number | null)[] {
    const clean = this.vals.filter((v) => v !== null).length;
    return clean >= this.fs ? this.vals.slice() : [];
  }
}
