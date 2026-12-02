import type { Settings, Walk } from './types';

export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export interface DayStat {
  key: string;
  start: number;
  steps: number;
  distance: number;
  walks: number;
}

/** Steps per day for the last `n` days ending on the day of `now`. Walks count on the day they end. */
export function lastDays(walks: Walk[], now: number, n: number): DayStat[] {
  const out: DayStat[] = [];
  const today = startOfDay(now);
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const start = d.getTime();
    out.push({ key: dayKey(start), start, steps: 0, distance: 0, walks: 0 });
  }
  const idx = new Map(out.map((d, i) => [d.key, i]));
  for (const w of walks) {
    const i = idx.get(dayKey(w.end));
    if (i === undefined || w.end > now) continue;
    out[i].steps += w.steps;
    out[i].distance += w.distance;
    out[i].walks += 1;
  }
  return out;
}

/** Consecutive days meeting the goal. Today counts if met; an unfinished today does not break the streak. */
/**
 * Consecutive days at or over the goal. A day on which you spent a banked rest
 * day counts as met: rest you earned does not break the streak.
 */
export function streak(walks: Walk[], now: number, goal: number, restDays: number[] = []): number {
  const byDay = new Map<string, number>();
  for (const w of walks) {
    if (w.end > now) continue;
    const k = dayKey(w.end);
    byDay.set(k, (byDay.get(k) ?? 0) + w.steps);
  }
  const rested = new Set(restDays.filter((t) => t <= now).map(dayKey));
  const met = (k: string) => (byDay.get(k) ?? 0) >= goal || rested.has(k);
  let s = 0;
  const d = new Date(startOfDay(now));
  // Today counts if met; an unfinished today does not break the streak.
  if (met(dayKey(d.getTime()))) s++;
  for (;;) {
    d.setDate(d.getDate() - 1);
    if (met(dayKey(d.getTime()))) s++;
    else break;
  }
  return s;
}

export function stepsFromDistance(m: number, s: Settings): number {
  return Math.round(m / s.strideM);
}

export function fmtDist(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`;
}

export function fmtDuration(ms: number, short = false): string {
  if (!isFinite(ms)) return '∞';
  const min = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (short) {
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${m}m`;
    return `${m}m`;
  }
  if (d) return `${d} day${d > 1 ? 's' : ''} ${h} h`;
  if (h) return `${h} h ${m} min`;
  return `${m} min`;
}

export function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const fmtInt = (n: number) => Math.round(n).toLocaleString('en-US');

/** A day at or above this multiple of the goal banks one rest day. */
export const BANK_MULTIPLE = 1.5;
export const BANK_MAX = 3;
export const REST_DAY_MS = 24 * 3_600_000;

/** Rest days banked and not yet spent. Earned from history, so it can be recomputed at any time. */
export function restBank(walks: Walk[], stalls: { reason: string; at: number }[], now: number, goal: number): { earned: number; spent: number; balance: number } {
  const byDay = new Map<string, number>();
  for (const w of walks) {
    if (w.end > now) continue;
    const k = dayKey(w.end);
    byDay.set(k, (byDay.get(k) ?? 0) + w.steps);
  }
  let earned = 0;
  for (const v of byDay.values()) if (v >= goal * BANK_MULTIPLE) earned++;
  const spent = stalls.filter((s) => s.reason === 'rest-day' && s.at <= now).length;
  return { earned, spent, balance: Math.max(0, Math.min(BANK_MAX, earned - spent)) };
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function partOfDay(h: number): string {
  if (h < 5) return 'night';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 21) return 'evening';
  return 'night';
}

/** "tonight", "tomorrow morning", "Thursday evening", "in 3 hours". */
export function whenPhrase(t: number, now: number): string {
  if (!isFinite(t)) return 'never';
  const diff = t - now;
  if (diff < 90 * 60_000) return `in ${Math.max(1, Math.round(diff / 60_000))} minutes`;
  if (diff < 5 * 3_600_000) return `in ${Math.round(diff / 3_600_000)} hours`;
  const d = new Date(t);
  const part = partOfDay(d.getHours());
  const days = Math.round((startOfDay(t) - startOfDay(now)) / 86_400_000);
  if (days === 0) return part === 'night' || part === 'evening' ? `tonight` : `this ${part}`;
  if (days === 1) return part === 'night' ? 'tomorrow night' : `tomorrow ${part}`;
  if (days < 7) return `${WEEKDAYS[d.getDay()]} ${part}`;
  return `in ${days} days`;
}

/** "last Tuesday", "yesterday", "this morning". */
export function agoPhrase(t: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000);
  const part = partOfDay(new Date(t).getHours());
  const h = new Date(t).getHours();
  if (days <= 0) return h < 5 ? 'early this morning' : part === 'night' ? 'tonight' : `this ${part}`;
  if (days === 1) return `yesterday ${part}`;
  if (days < 7) return `on ${WEEKDAYS[new Date(t).getDay()]}`;
  if (days < 14) return `last ${WEEKDAYS[new Date(t).getDay()]}`;
  const sameYear = new Date(t).getFullYear() === new Date(now).getFullYear();
  return `on ${new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })}`;
}

export function walkTitle(t: number): string {
  const d = new Date(t);
  return `${WEEKDAYS[d.getDay()]} ${partOfDay(d.getHours())} walk`;
}

/** Distance split for the big readout: "4.5" + "km", or "640" + "m". */
export function splitDist(m: number): { n: string; u: string } {
  if (m < 1000) return { n: String(Math.round(m)), u: 'm' };
  return { n: (m / 1000).toFixed(m < 100_000 ? 1 : 0), u: 'km' };
}

/** "1 walk", "3 walks". */
export const plural = (n: number, one: string, many = one + 's') => `${fmtInt(n)} ${n === 1 ? one : many}`;
