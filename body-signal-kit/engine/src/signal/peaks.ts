/**
 * Streaming peak detector for quasi-periodic signals (pulse waves, breathing).
 * A sample is a peak when it is the maximum within +/- `refractory / 2` seconds and
 * exceeds an adaptive threshold derived from the recent signal amplitude.
 */
export interface PeakOptions {
  fs: number;
  /** Minimum seconds between peaks (0.33 s = 180 bpm). */
  refractory: number;
  /** Fraction of the recent amplitude (robust max) a peak must exceed. */
  thresholdRatio?: number;
  /** Seconds of history used to estimate amplitude. */
  window?: number;
}

export interface Peak { t: number; value: number; index: number }

export class PeakDetector {
  private buf: { t: number; v: number; i: number }[] = [];
  private lastPeakT = -Infinity;
  private count = 0;
  private half: number;
  private readonly winN: number;

  constructor(private opts: PeakOptions) {
    this.half = Math.max(1, Math.round(opts.refractory * opts.fs / 2));
    this.winN = Math.round((opts.window ?? 4) * opts.fs);
  }

  /** Change the minimum spacing, e.g. from a spectral rate estimate, so slow hearts don't double count. */
  setRefractory(seconds: number): void {
    this.opts = { ...this.opts, refractory: seconds };
    this.half = Math.max(1, Math.round(seconds * this.opts.fs / 2));
  }

  get refractory(): number { return this.opts.refractory; }

  /** Push one uniform sample. Returns a peak (delayed by refractory/2) or null. */
  push(t: number, v: number): Peak | null {
    this.buf.push({ t, v, i: this.count++ });
    if (this.buf.length > this.winN) this.buf.shift();
    const n = this.buf.length;
    const c = n - 1 - this.half; // candidate index in buffer
    if (c < this.half) return null;
    const cand = this.buf[c];
    for (let k = c - this.half; k <= c + this.half; k++) {
      if (k !== c && this.buf[k].v >= cand.v) return null;
    }
    // Amplitude: 90th percentile of |x| in the window, but at least half the max so sparse spikes still set the scale.
    const abs = this.buf.map((s) => Math.abs(s.v)).sort((a, b) => a - b);
    const amp = Math.max(abs[Math.floor(abs.length * 0.9)] || 0, 0.5 * abs[abs.length - 1]);
    if (cand.v <= (this.opts.thresholdRatio ?? 0.3) * amp || cand.v <= 0) return null;
    if (cand.t - this.lastPeakT < this.opts.refractory) return null;
    this.lastPeakT = cand.t;
    return { t: cand.t, value: cand.v, index: cand.i };
  }

  reset(): void { this.buf = []; this.lastPeakT = -Infinity; this.count = 0; }
}

/** Offline convenience: all peaks of an array. */
export function findPeaks(xs: ArrayLike<number>, opts: PeakOptions): Peak[] {
  const d = new PeakDetector(opts); const out: Peak[] = [];
  for (let i = 0; i < xs.length; i++) { const p = d.push(i / opts.fs, xs[i]); if (p) out.push(p); }
  // Flush the tail by padding with the last value's negative so trailing peaks resolve.
  const pad = Math.round(opts.refractory * opts.fs);
  for (let i = 0; i < pad; i++) { const p = d.push((xs.length + i) / opts.fs, -Infinity); if (p) out.push(p); }
  return out;
}

export function median(xs: number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function percentile(xs: ArrayLike<number>, p: number): number {
  if (!xs.length) return NaN;
  const s = Array.from(xs).sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[idx];
}
