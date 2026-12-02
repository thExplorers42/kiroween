import type { LoggedEvent, TapeSummary } from './app';
import type { PauseEvent, SoundEvent } from './detector';

/** One line of the evidence log. Snores are grouped into episodes so the log stays readable. */
export type LogItem =
  | { kind: 'pause'; start: number; end: number; entry: LoggedEvent; event: PauseEvent }
  | { kind: 'snoring'; start: number; end: number; count: number; loudest: number; clip?: LoggedEvent }
  | { kind: 'sound'; start: number; end: number; entry: LoggedEvent; event: SoundEvent };

const EPISODE_GAP = 60;

export function buildLog(entries: LoggedEvent[]): LogItem[] {
  const items: LogItem[] = [];
  let ep: Extract<LogItem, { kind: 'snoring' }> | null = null;
  const sorted = [...entries].sort((a, b) => a.event.start - b.event.start);
  for (const entry of sorted) {
    const e = entry.event;
    if (e.kind === 'snore') {
      if (ep && e.start - ep.end <= EPISODE_GAP) {
        ep.end = e.end; ep.count++; ep.loudest = Math.max(ep.loudest, e.peakExcess);
        if (!ep.clip && entry.clipKey) ep.clip = entry;
      } else {
        ep = { kind: 'snoring', start: e.start, end: e.end, count: 1, loudest: e.peakExcess, clip: entry.clipKey ? entry : undefined };
        items.push(ep);
      }
    } else if (e.kind === 'pause') {
      items.push({ kind: 'pause', start: e.start, end: e.end, entry, event: e });
    } else {
      items.push({ kind: 'sound', start: e.start, end: e.end, entry, event: e });
    }
  }
  return items.sort((a, b) => a.start - b.start);
}

/** VHS-style clock: 02:14:07 AM */
export function clock(ms: number, seconds = true): string {
  const d = new Date(ms);
  let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(h)}:${p(d.getMinutes())}${seconds ? ':' + p(d.getSeconds()) : ''} ${ap}`;
}

/** VHS-style date: DEC. 02 2026 */
export function vhsDate(ms: number): string {
  const d = new Date(ms);
  const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()];
  return `${m}. ${String(d.getDate()).padStart(2, '0')} ${d.getFullYear()}`;
}

export function duration(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m) return `${m} min ${String(s).padStart(2, '0')} s`;
  return `${s} s`;
}

export function counter(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(h)}:${p(m)}:${p(s)}`;
}

export function nightOf(t: TapeSummary): string {
  // A tape started after midnight belongs to the night before.
  const d = new Date(t.clockStart);
  if (d.getHours() < 12) d.setDate(d.getDate() - 1);
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Compact duration for big stat numbers: 7h 12m, 18m, 40s. */
export function shortDuration(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m} min`;
  return `${Math.round(sec)} s`;
}
