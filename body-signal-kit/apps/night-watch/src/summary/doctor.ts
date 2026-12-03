import type { TapeSummary } from '../app';
import type { PauseEvent } from '../detector';
import { clockAt, stretches } from '../draw/nightDraw';
import { missedNote } from '../night/recovery';
import { hourlyBins } from '../report/hourly';
import { duration, nightOf, plural } from '../tape';

/** Data behind the one-page printout a person brings to their doctor. */
export interface DoctorSummary {
  nightOf: string;
  start: string;
  end: string;
  duration: string;
  snoring: {
    minutes: number;
    percent: number;
    events: number;
    longest: { start: string; end: string; minutes: number } | null;
  };
  pauses: {
    count: number;
    perHour: number | null;
    longest: { at: string; seconds: number } | null;
    rows: { n: number; at: string; seconds: number; clip: boolean }[];
    more: number;
  };
  hours: { label: string; snoreMinutes: number; pauses: number }[];
  busiest: { label: string; snoreMinutes: number; pauses: number } | null;
  missed: { seconds: number; text: string } | null;
  lines: string[];
}

const MIN_HOURS_FOR_RATE = 7200; // seconds

export function doctorSummary(s: TapeSummary, opts?: { maxRows?: number }): DoctorSummary {
  const maxRows = Math.max(0, opts?.maxRows ?? 20);
  const clock = (t: number, seconds: boolean) => clockAt(s.clockStart, t, { seconds });

  // Snoring
  const minutes = s.snoreMinutes;
  const percent = s.duration > 0 ? Math.round((100 * minutes * 60) / s.duration) : 0;
  const snoreEvents = s.entries.map((e) => e.event).filter((e) => e.kind === 'snore').sort((a, b) => a.start - b.start);
  let longest: DoctorSummary['snoring']['longest'] = null;
  let longestLen = -1;
  for (const st of stretches(snoreEvents, { gap: 90, min: 30 })) {
    if (st.end - st.start > longestLen) {
      longestLen = st.end - st.start;
      longest = { start: clock(st.start, false), end: clock(st.end, false), minutes: Math.max(1, Math.round(longestLen / 60)) };
    }
  }

  // Pauses
  const pauseEntries = s.entries
    .filter((e) => e.event.kind === 'pause')
    .sort((a, b) => a.event.start - b.event.start);
  const count = pauseEntries.length;
  const allRows = pauseEntries.map((e, i) => ({
    n: i + 1,
    at: clock(e.event.start, true),
    seconds: Math.round((e.event as PauseEvent).duration),
    clip: Boolean(e.clipKey),
  }));
  let longestPause: DoctorSummary['pauses']['longest'] = null;
  let longestDur = -1;
  for (const e of pauseEntries) {
    const d = (e.event as PauseEvent).duration;
    if (d > longestDur) {
      longestDur = d;
      longestPause = { at: clock(e.event.start, true), seconds: Math.round(d) };
    }
  }
  const perHour = s.duration >= MIN_HOURS_FOR_RATE ? Math.round((count / (s.duration / 3600)) * 10) / 10 : null;

  // Hours
  const hours = hourlyBins(s).map((b) => ({ label: b.label, snoreMinutes: b.snoreMinutes, pauses: b.pauses }));
  let busiest: DoctorSummary['busiest'] = null;
  for (const h of hours) {
    if (h.pauses === 0 && h.snoreMinutes === 0) continue;
    if (!busiest || h.pauses > busiest.pauses || (h.pauses === busiest.pauses && h.snoreMinutes > busiest.snoreMinutes)) busiest = h;
  }

  // Missed
  const note = missedNote(s.gaps ?? [], 60);
  const missed = note ? { seconds: Math.round(note.total), text: duration(Math.round(note.total)) } : null;

  // Sentences
  const start = clock(0, false);
  const end = clock(s.duration, false);
  const lines: string[] = [];
  lines.push(`Recorded ${start} to ${end} (${duration(s.duration)}).${missed ? ` About ${missed.text} of the night was not recorded.` : ''}`);
  if (minutes === 0) lines.push('No steady snoring.');
  else lines.push(`Snoring in ${minutes} min, ${percent}% of the recording${longest ? `, longest run ${longest.start} to ${longest.end}` : ''}.`);
  if (count === 0 || !longestPause) {
    lines.push('No possible breathing pauses.');
  } else {
    const where = clock(pauseEntries.find((e) => clock(e.event.start, true) === longestPause!.at)!.event.start, false);
    const body = count === 1
      ? `1 possible breathing pause, ${longestPause.seconds} s at ${where}.`
      : `${plural(count, 'possible breathing pause', 'possible breathing pauses')}, the longest ${longestPause.seconds} s at ${where}.`;
    lines.push(perHour !== null ? `${body} ${perHour} per hour.` : body);
  }
  if (busiest && count >= 2) lines.push(`Most pauses in the ${busiest.label} hour.`);

  return {
    nightOf: nightOf(s),
    start, end,
    duration: duration(s.duration),
    snoring: { minutes, percent, events: s.snoreEvents, longest },
    pauses: { count, perHour, longest: longestPause, rows: allRows.slice(0, maxRows), more: Math.max(0, allRows.length - maxRows), },
    hours, busiest, missed, lines,
  };
}
