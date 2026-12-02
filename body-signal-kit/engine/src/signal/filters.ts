/**
 * Biquad filters (RBJ cookbook) and Butterworth cascades.
 * All filters are causal and stateful so they can run sample-by-sample on live data.
 */

export interface Filter {
  process(x: number): number;
  reset(): void;
}

export class Biquad implements Filter {
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  private primed = false;
  constructor(
    private b0: number, private b1: number, private b2: number,
    private a1: number, private a2: number,
  ) {}

  process(x: number): number {
    if (!this.primed) {
      // Start from steady state for a DC input to avoid a large start-up transient.
      const dcGain = (this.b0 + this.b1 + this.b2) / (1 + this.a1 + this.a2);
      const y = Number.isFinite(dcGain) ? x * dcGain : 0;
      this.x1 = this.x2 = x; this.y1 = this.y2 = y;
      this.primed = true;
    }
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }

  reset(): void { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.primed = false; }

  static lowpass(fs: number, f0: number, q = Math.SQRT1_2): Biquad {
    const w = (2 * Math.PI * f0) / fs, c = Math.cos(w), a = Math.sin(w) / (2 * q), a0 = 1 + a;
    return new Biquad(((1 - c) / 2) / a0, (1 - c) / a0, ((1 - c) / 2) / a0, (-2 * c) / a0, (1 - a) / a0);
  }

  static highpass(fs: number, f0: number, q = Math.SQRT1_2): Biquad {
    const w = (2 * Math.PI * f0) / fs, c = Math.cos(w), a = Math.sin(w) / (2 * q), a0 = 1 + a;
    return new Biquad(((1 + c) / 2) / a0, -(1 + c) / a0, ((1 + c) / 2) / a0, (-2 * c) / a0, (1 - a) / a0);
  }
}

export class Cascade implements Filter {
  constructor(private stages: Filter[]) {}
  process(x: number): number { let y = x; for (const s of this.stages) y = s.process(y); return y; }
  reset(): void { for (const s of this.stages) s.reset(); }
}

/** Q values for the 2nd-order sections of a 4th-order Butterworth. */
const BUTTER4_Q = [0.5411961, 1.3065630];

/** 4th-order Butterworth band-pass built as HP(4) * LP(4). */
export function bandpass(fs: number, low: number, high: number): Cascade {
  return new Cascade([
    ...BUTTER4_Q.map((q) => Biquad.highpass(fs, low, q)),
    ...BUTTER4_Q.map((q) => Biquad.lowpass(fs, high, q)),
  ]);
}

export function lowpass4(fs: number, f0: number): Cascade {
  return new Cascade(BUTTER4_Q.map((q) => Biquad.lowpass(fs, f0, q)));
}

export function highpass4(fs: number, f0: number): Cascade {
  return new Cascade(BUTTER4_Q.map((q) => Biquad.highpass(fs, f0, q)));
}

/** Apply a filter to a whole array (forward only). */
export function filterArray(filter: Filter, xs: ArrayLike<number>): Float64Array {
  const out = new Float64Array(xs.length);
  for (let i = 0; i < xs.length; i++) out[i] = filter.process(xs[i]);
  return out;
}

/** Remove a linear trend (least squares). */
export function detrend(xs: ArrayLike<number>): Float64Array {
  const n = xs.length; const out = new Float64Array(n);
  if (n === 0) return out;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sx += i; sy += xs[i]; sxx += i * i; sxy += i * xs[i]; }
  const d = n * sxx - sx * sx;
  const slope = d === 0 ? 0 : (n * sxy - sx * sy) / d;
  const icpt = (sy - slope * sx) / n;
  for (let i = 0; i < n; i++) out[i] = xs[i] - (icpt + slope * i);
  return out;
}

/** Exponential moving average helper. */
export class Ema {
  value: number | null = null;
  constructor(public alpha: number) {}
  push(x: number): number { this.value = this.value === null ? x : this.value + this.alpha * (x - this.value); return this.value; }
}
