/**
 * Collects what happened during a session: timestamped events, downsampled
 * numeric series and a summary object. Apps decide what to record; the
 * recorder only keeps it compact and serialisable.
 */
export interface RecordedEvent<K extends string = string, D = unknown> { t: number; kind: K; data: D }

export interface SessionRecord<S = Record<string, unknown>> {
  id: string;
  app: string;
  mode: 'live' | 'demo';
  startedAt: number;
  endedAt: number;
  events: RecordedEvent[];
  series: Record<string, [number, number][]>;
  summary: S;
}

export class SessionRecorder<S extends Record<string, unknown> = Record<string, unknown>> {
  readonly events: RecordedEvent[] = [];
  readonly series: Record<string, [number, number][]> = {};
  private lastPoint: Record<string, number> = {};
  summary = {} as S;
  readonly startedAt = Date.now();

  constructor(readonly id: string, readonly app: string, readonly mode: 'live' | 'demo') {}

  event<D>(t: number, kind: string, data: D): RecordedEvent<string, D> {
    const e = { t, kind, data };
    this.events.push(e);
    return e;
  }

  /** Add a point to a series, keeping at most one point per `every` seconds. */
  point(name: string, t: number, value: number, every = 1): void {
    if (t - (this.lastPoint[name] ?? -Infinity) < every) return;
    this.lastPoint[name] = t;
    (this.series[name] ??= []).push([round(t, 2), round(value, 3)]);
  }

  finish(): SessionRecord<S> {
    return {
      id: this.id, app: this.app, mode: this.mode,
      startedAt: this.startedAt, endedAt: Date.now(),
      events: this.events, series: this.series, summary: this.summary,
    };
  }
}

function round(x: number, d: number): number { const k = 10 ** d; return Math.round(x * k) / k; }
