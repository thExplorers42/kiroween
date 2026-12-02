/**
 * Turns irregularly timed samples (camera frames arrive with jitter) into a
 * uniform stream at a fixed rate using linear interpolation.
 */
export class UniformResampler {
  private lastT: number | null = null;
  private lastV = 0;
  private nextT: number | null = null;
  readonly dt: number;

  constructor(public readonly fs: number, private readonly maxGap = 0.5) {
    this.dt = 1 / fs;
  }

  /** Push a sample at time t (seconds). Returns zero or more uniform samples. */
  push(t: number, v: number): { t: number; v: number }[] {
    const out: { t: number; v: number }[] = [];
    if (this.lastT === null || t - this.lastT > this.maxGap || t <= this.lastT) {
      // First sample, a long dropout or a clock reset: restart the grid here.
      this.lastT = t; this.lastV = v; this.nextT = t;
      out.push({ t, v }); this.nextT = t + this.dt;
      return out;
    }
    while (this.nextT !== null && this.nextT <= t) {
      const a = (this.nextT - this.lastT) / (t - this.lastT);
      out.push({ t: this.nextT, v: this.lastV + a * (v - this.lastV) });
      this.nextT += this.dt;
    }
    this.lastT = t; this.lastV = v;
    return out;
  }

  reset(): void { this.lastT = null; this.nextT = null; }
}
