/**
 * Hysteresis event detector. An event opens when the score rises above `on`,
 * stays open while it is above `off`, and is emitted on close if its duration
 * is within [minDuration, maxDuration]. Short dips below `off` shorter than
 * `bridge` seconds are merged into the same event.
 */
export interface EventDetectorOptions {
  on: number;
  off: number;
  minDuration: number;
  maxDuration?: number;
  bridge?: number;
}

export interface DetectedEvent<M = unknown> {
  start: number;
  end: number;
  peak: number;
  /** Arbitrary per-frame metadata accumulated by the caller-provided reducer. */
  meta: M;
}

export class EventDetector<M = undefined> {
  private open: { start: number; lastAbove: number; peak: number; meta: M } | null = null;

  constructor(
    private opts: EventDetectorOptions,
    private reduce?: (acc: M | undefined, frame: unknown) => M,
  ) {}

  /** Push a score at time t. Returns a finished event or null. `frame` is passed to the reducer. */
  push(t: number, score: number, frame?: unknown): DetectedEvent<M> | null {
    const bridge = this.opts.bridge ?? 0;
    if (this.open) {
      if (score >= this.opts.off) {
        this.open.lastAbove = t;
        this.open.peak = Math.max(this.open.peak, score);
        if (this.reduce) this.open.meta = this.reduce(this.open.meta, frame);
        return null;
      }
      if (t - this.open.lastAbove <= bridge) return null;
      return this.close();
    }
    if (score >= this.opts.on) {
      this.open = { start: t, lastAbove: t, peak: score, meta: this.reduce ? this.reduce(undefined, frame) : (undefined as M) };
    }
    return null;
  }

  /** Close any open event (e.g. at end of session). */
  flush(): DetectedEvent<M> | null { return this.open ? this.close() : null; }

  get isOpen(): boolean { return this.open !== null; }

  private close(): DetectedEvent<M> | null {
    const o = this.open!; this.open = null;
    const dur = o.lastAbove - o.start;
    if (dur < this.opts.minDuration) return null;
    if (this.opts.maxDuration !== undefined && dur > this.opts.maxDuration) return null;
    return { start: o.start, end: o.lastAbove, peak: o.peak, meta: o.meta };
  }
}

/** Rolling percentile over the last N values, used for adaptive noise floors. */
export class RollingPercentile {
  private buf: number[] = [];
  private sorted: number[] | null = null;
  constructor(private size: number, private p: number) {}
  push(x: number): void { this.buf.push(x); if (this.buf.length > this.size) this.buf.shift(); this.sorted = null; }
  get value(): number {
    if (!this.buf.length) return NaN;
    if (!this.sorted) this.sorted = [...this.buf].sort((a, b) => a - b);
    return this.sorted[Math.min(this.sorted.length - 1, Math.floor(this.p * this.sorted.length))];
  }
  get length(): number { return this.buf.length; }
}
