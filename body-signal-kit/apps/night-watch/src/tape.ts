import type { LoggedEvent, TapeSummary } from './app';
import type { PauseEvent, SoundEvent } from './detector';
import { clockAt, fmtDur, stretches, type Spec, type Wave } from './draw/nightDraw';

/** One line of the tape log. Snores are grouped into stretches so the log stays readable. */
export interface Moment {
  id: string;
  kind: 'pause' | 'snoring' | 'sound';
  start: number;
  end: number;
  /** The logged event that carries the clip to play, if one was kept. */
  clip?: LoggedEvent;
  /** Pause length in seconds, or snores in a stretch. */
  duration: number;
  count?: number;
}

export function moments(s: TapeSummary): Moment[] {
  const sorted = [...s.entries].sort((a, b) => a.event.start - b.event.start);
  const out: Moment[] = [];
  for (const e of sorted) {
    if (e.event.kind === 'pause') {
      const p = e.event as PauseEvent;
      out.push({ id: e.id, kind: 'pause', start: p.start, end: p.end, clip: e.clipKey ? e : undefined, duration: p.duration });
    } else if (e.event.kind === 'sound' && e.clipKey) {
      out.push({ id: e.id, kind: 'sound', start: e.event.start, end: e.event.end, clip: e, duration: e.event.end - e.event.start });
    }
  }
  const snores = sorted.filter((e) => e.event.kind === 'snore');
  // Short nights still get their snoring listed: a stretch counts from 30 s.
  for (const st of stretches(snores.map((e) => e.event), { gap: 90, min: 30 })) {
    const clip = snores.find((e) => e.clipKey && e.event.start >= st.start - 1 && e.event.start <= st.end);
    out.push({ id: `s${Math.round(st.start)}`, kind: 'snoring', start: st.start, end: st.end, clip, duration: st.end - st.start, count: st.count });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** The moment the tape opens on: the longest possible pause, else the loudest snoring, else any clip. */
export function leadMoment(list: Moment[]): Moment | null {
  const withClip = list.filter((m) => m.clip);
  const pauses = withClip.filter((m) => m.kind === 'pause');
  if (pauses.length) return pauses.reduce((a, b) => (b.duration > a.duration ? b : a));
  const snoring = withClip.filter((m) => m.kind === 'snoring');
  if (snoring.length) return snoring.reduce((a, b) => (b.duration > a.duration ? b : a));
  return withClip[0] ?? null;
}

export const at = (s: TapeSummary, t: number, seconds = true) => clockAt(s.clockStart, t, { seconds });

export function momentTitle(m: Moment): string {
  return m.kind === 'pause' ? 'Possible breathing pause' : m.kind === 'snoring' ? 'Snoring' : 'Sound';
}

export function momentDetail(m: Moment): string {
  if (m.kind === 'pause') return `${Math.round(m.duration)} s quiet, then a gasp`;
  if (m.kind === 'snoring') return `${fmtDur(m.duration)}, ${m.count} snores`;
  return `Movement or a noise, ${fmtDur(m.duration)}`;
}

export function snoringSeconds(s: TapeSummary): number { return s.snoreMinutes * 60; }

/** Headline sentence: "2 h 45 m of snoring. 3 possible breathing pauses, the longest 27 s at 03:12." */
export function headline(s: TapeSummary): { lead: string; pauses: string; tail: string } {
  const snore = s.snoreMinutes > 0 ? `${fmtDur(snoringSeconds(s))} of snoring.` : 'No steady snoring.';
  const longest = s.entries.filter((e) => e.event.kind === 'pause').reduce<PauseEvent | null>((a, e) => {
    const p = e.event as PauseEvent; return !a || p.duration > a.duration ? p : a;
  }, null);
  if (!longest) return { lead: snore, pauses: 'No long quiet stretches', tail: '.' };
  return {
    lead: snore,
    pauses: s.pauses === 1 ? '1 possible breathing pause' : `${s.pauses} possible breathing pauses`,
    tail: s.pauses === 1 ? `, ${Math.round(longest.duration)} s at ${at(s, longest.start, false)}.` : `, the longest ${Math.round(longest.duration)} s at ${at(s, longest.start, false)}.`,
  };
}

export function nightOf(s: TapeSummary, style: 'long' | 'short' = 'long'): string {
  // A tape started between midnight and 6am belongs to the night before.
  const d = new Date(s.clockStart);
  if (d.getHours() < 6) d.setDate(d.getDate() - 1);
  return style === 'long'
    ? d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
    : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function span(s: TapeSummary): string {
  return `${at(s, 0, false)}–${at(s, s.duration, false)}`;
}

/** Elapsed counter: 01:41:28 */
export function counter(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(h)}:${p(m)}:${p(x)}`;
}

/** Plain duration for sentences: "7 h 12 min", "4 min 10 s", "40 s". */
export function duration(sec: number): string {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), x = Math.floor(sec % 60);
  if (h) return `${h} h ${m} min`;
  if (m) return x ? `${m} min ${x} s` : `${m} min`;
  return `${x} s`;
}

/** VHS date for the footage panel: DEC.02 2026 */
export function vhsDate(ms: number): string {
  const d = new Date(ms);
  const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()];
  return `${m}.${String(d.getDate()).padStart(2, '0')} ${d.getFullYear()}`;
}

export const SHORT_NIGHT = 5 * 60;

/** "2 h 45 m snoring" or "no snoring". */
export function fmtSnore(s: TapeSummary): string {
  return s.snoreMinutes > 0 ? `${fmtDur(s.snoreMinutes * 60)} snoring` : 'no snoring';
}

/** Whole-night pictures for any tape. Tapes from before v2 only have the 10 s level series. */
export function nightPictures(s: TapeSummary): { spec: Spec; wave: Wave } {
  if (s.spec && s.wave && s.spec.db.length) return { spec: s.spec, wave: s.wave };
  const step = 10;
  const n = Math.max(1, Math.ceil(s.duration / step));
  const db: number[][] = Array.from({ length: n }, () => [-60]);
  const peak = new Array<number>(n).fill(0);
  for (const [t, v] of s.level) {
    const i = Math.min(n - 1, Math.floor(t / step));
    db[i] = [v - 60]; peak[i] = 10 ** (v / 20) / 100;
  }
  return { spec: { step, bands: [60, 4000], db }, wave: { step, peak, rms: peak.map((p) => p * 0.6) } };
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export type { SoundEvent };
