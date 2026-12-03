/**
 * The sample night: 7 h 12 m of synthetic bedroom audio (engine NightSynth) run through the real
 * NightDetector (design/round2/data/build-night.ts), packed by scripts/build-sample.mjs.
 * Loaded lazily (dynamic import) so the first screen does not wait for it.
 */
import data from './night-sample.json';
import clipUrl from './clip-0312.mp3?url';
import type { LoggedEvent, Tape, TapeSummary } from '../app';
import type { NightEvent } from '../detector';
import type { Spec, Wave } from '../draw/nightDraw';

export interface SampleNight {
  tape: Tape;
  /** The 03:12 clip: real synth audio, compressed, with its pictures precomputed. */
  keyClip: { start: number; end: number; url: string; wave: Wave; spec: Spec; pause: { start: number; end: number; duration: number } };
  history: { date: string; weekday: string; pauses: number; longestPause: number }[];
}

const KINDS = ['snore', 'sound', 'pause'] as const;
const unq = (a: number[]) => a.map((v) => v / 10000);

/** Yesterday at 23:12:00 local time, so the sample reads as last night. */
function clockStart(now = new Date()): number {
  const [h, m, s] = data.clock.split(':').map(Number);
  const d = new Date(now); d.setDate(d.getDate() - 1); d.setHours(h, m, s, 0);
  return d.getTime();
}

let cached: SampleNight | null = null;

export function sampleNight(): SampleNight {
  if (cached) return cached;
  const events: NightEvent[] = (data.events as number[][]).map((e) => KINDS[e[0]] === 'pause'
    ? { kind: 'pause', start: e[1], end: e[2], duration: e[3], breathInterval: e[4] }
    : { kind: KINDS[e[0]] as 'snore' | 'sound', start: e[1], end: e[2], peakExcess: e[3] });
  const key = data.clip;
  let lastSnoreClip = -Infinity;
  const entries: LoggedEvent[] = events.map((event, i) => {
    const entry: LoggedEvent = { id: `e${i + 1}`, event };
    // Same clip rules as the detector: every pause and sound, a snore at most every 2 minutes.
    if (event.kind === 'pause') {
      const isKey = Math.abs(event.start - (key.start + key.pause.start)) < 1;
      entry.clipKey = isKey ? 'sample/key' : `sample/${i}`;
      entry.clipStart = isKey ? key.start : event.start - 8;
      entry.clipEnd = isKey ? key.end : event.end + 4.2;
    } else if (event.kind === 'sound' || event.start - lastSnoreClip > 120) {
      if (event.kind === 'snore') lastSnoreClip = event.start;
      entry.clipKey = `sample/${i}`;
      entry.clipStart = event.start - 1.5;
      entry.clipEnd = event.end + (event.kind === 'snore' ? 10 : 1.5);
    }
    return entry;
  });
  const cs = clockStart();
  const summary: TapeSummary = {
    ...data.summary, duration: data.duration, clockStart: cs, entries,
    level: data.level as [number, number][],
    spec: data.spec, wave: { step: data.wave.step, peak: unq(data.wave.peak), rms: unq(data.wave.rms) },
    gaps: [], status: 'done', sample: true,
  };
  cached = {
    tape: { id: 'sample', app: 'night-watch', mode: 'demo', startedAt: cs, endedAt: cs + data.duration * 1000, summary },
    keyClip: {
      start: key.start, end: key.end, url: clipUrl, pause: key.pause,
      wave: { step: key.wave.step, peak: unq(key.wave.peak), rms: unq(key.wave.rms) }, spec: key.spec,
    },
    history: data.history,
  };
  return cached;
}
