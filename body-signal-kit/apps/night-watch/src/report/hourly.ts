import type { TapeSummary } from '../app';

export interface HourBin {
  /** ms, start of the clock hour */
  start: number;
  /** "23:00", 24-hour */
  label: string;
  snores: number;
  /** Clock minutes in this hour with at least 2 snores. */
  snoreMinutes: number;
  pauses: number;
  /** Seconds of this hour inside the recording. */
  covered: number;
}

const MIN = 60_000;

function hourStart(ms: number): number {
  const d = new Date(ms);
  d.setMinutes(0, 0, 0);
  return d.getTime();
}

function nextHour(ms: number): number {
  const d = new Date(ms);
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return d.getTime();
}

export function hourlyBins(s: TapeSummary): HourBin[] {
  if (!(s.duration > 0)) return [];
  const from = s.clockStart;
  const to = s.clockStart + s.duration * 1000;
  const bins: HourBin[] = [];
  for (let h = hourStart(from); h < to; h = nextHour(h)) {
    const d = new Date(h);
    bins.push({
      start: h,
      label: `${String(d.getHours()).padStart(2, '0')}:00`,
      snores: 0,
      snoreMinutes: 0,
      pauses: 0,
      covered: (Math.min(to, nextHour(h)) - Math.max(from, h)) / 1000,
    });
  }
  const binAt = (ms: number): HourBin | undefined => {
    let found: HourBin | undefined;
    for (const b of bins) if (b.start <= ms) found = b;
    return found;
  };
  const perMinute = new Map<number, number>();
  for (const { event } of s.entries) {
    const ms = from + event.start * 1000;
    if (event.kind === 'pause') {
      const b = binAt(ms);
      if (b) b.pauses++;
    } else if (event.kind === 'snore') {
      const b = binAt(ms);
      if (b) b.snores++;
      const m = Math.floor(ms / MIN);
      perMinute.set(m, (perMinute.get(m) ?? 0) + 1);
    }
  }
  for (const [m, n] of perMinute) {
    if (n < 2) continue;
    const b = binAt(m * MIN);
    if (b) b.snoreMinutes++;
  }
  return bins;
}
