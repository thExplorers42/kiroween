import type { StoredSession } from '@bsk/engine';
import type { HeartSummary } from './app';

/** One row of the session log, flattened from a stored session. */
export interface LogEntry {
  id: string; startedAt: number;
  kind: 'camera' | 'breathe';
  before: number | null; after: number | null;
  change: number | null;
  phantomEnd: number | null;
  breaths: number;
  minutes: number;
  /** Seconds of guided breathing. */
  seconds: number;
}

export function toEntry(s: StoredSession<HeartSummary>): LogEntry {
  const m = s.summary;
  const before = m.before ?? null;
  const after = m.after ?? null;
  const secs = m.breathingS ?? 0;
  return {
    id: s.id, startedAt: s.startedAt,
    kind: m.kind ?? 'camera', // older records have no kind
    before, after,
    change: typeof before === 'number' && typeof after === 'number' ? after - before : null,
    phantomEnd: m.phantomEnd ?? null,
    breaths: m.breaths ?? 0,
    minutes: secs > 0 ? Math.max(1, Math.round(secs / 60)) : 0,
    seconds: secs,
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day, 'YYYY-MM-DD'. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole-day number of the local calendar day (DST-safe: built from local parts, read as UTC). */
function dayNum(ts: number): number {
  const d = new Date(ts);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

export interface WeekDay { key: string; letter: string; done: boolean; today: boolean }
export interface Ritual {
  total: number;
  daysThisWeek: number;
  week: WeekDay[];
  streak: number;
  last: LogEntry | null;
  otherStartsAt: number | null;
  headline: string;
  line: string | null;
}

/** Entries that have already happened (clock skew guard), newest first. */
function past(sessions: StoredSession<HeartSummary>[], now: number): LogEntry[] {
  return sessions.filter((s) => s.startedAt <= now).map(toEntry).sort((a, b) => b.startedAt - a.startedAt);
}

export function ritual(sessions: StoredSession<HeartSummary>[], now: number): Ritual {
  const entries = past(sessions, now);
  const today = dayNum(now);
  const days = new Set(entries.map((e) => dayNum(e.startedAt)));

  const nowDate = new Date(now);
  const week: WeekDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - i);
    week.push({
      key: dayKey(d.getTime()),
      letter: 'MTWTFSS'[(d.getDay() + 6) % 7],
      done: days.has(today - i),
      today: i === 0,
    });
  }
  const daysThisWeek = week.filter((w) => w.done).length;

  // Streak ends today, or yesterday if today has no session yet.
  let streak = 0;
  for (let n = days.has(today) ? today : today - 1; days.has(n); n--) streak++;

  const last = entries[0] ?? null;
  const other = entries.find((e) => e.kind === 'camera' && e.phantomEnd !== null);
  const otherStartsAt = other && now - other.startedAt <= 14 * 86400000 ? other.phantomEnd : null;

  const headline = entries.length === 0 ? 'Your first session'
    : daysThisWeek === 0 ? 'Welcome back'
    : daysThisWeek === 1 ? '1 day this week'
    : `${daysThisWeek} days this week`;

  let line: string | null = null;
  if (last) {
    line = last.kind === 'breathe' ? `Last time you breathed along for ${last.minutes || 1} min.`
      : last.before !== null && last.after !== null ? `Last time ${last.before} → ${last.after} bpm.`
      : 'Last time the reading was unclear.';
    if (streak >= 2) line += ` ${streak} days in a row.`;
  }
  return { total: entries.length, daysThisWeek, week, streak, last, otherStartsAt, headline, line };
}

export interface LogGroup { title: string; entries: LogEntry[] }

/** Newest first, grouped Today / Yesterday / This week (2-6 days ago) / Earlier. */
export function groupForList(sessions: StoredSession<HeartSummary>[], now: number): LogGroup[] {
  const today = dayNum(now);
  const groups: LogGroup[] = ['Today', 'Yesterday', 'This week', 'Earlier'].map((title) => ({ title, entries: [] }));
  for (const e of past(sessions, now)) {
    const age = today - dayNum(e.startedAt);
    groups[age === 0 ? 0 : age === 1 ? 1 : age <= 6 ? 2 : 3].entries.push(e);
  }
  return groups.filter((g) => g.entries.length > 0);
}

export function changeText(e: LogEntry): string {
  if (e.kind === 'breathe') return `${e.breaths} slow breaths`;
  if (e.change === null) return 'Reading unclear';
  return e.change < 0 ? `${-e.change} bpm lower` : e.change > 0 ? `${e.change} bpm higher` : 'No change';
}
