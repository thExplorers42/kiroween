import { describe, expect, it, vi } from 'vitest';
import type { TapeSummary } from '../app';
import type { NightEvent } from '../detector';
import { doctorSummary } from './doctor';

const CLOCK = new Date(2026, 11, 1, 23, 12, 0).getTime();
const H = 3600;

const snore = (start: number, len = 2): NightEvent => ({ kind: 'snore', start, end: start + len, peakExcess: 15 });
const pause = (start: number, d = 20): NightEvent => ({ kind: 'pause', start, end: start + d, duration: d, breathInterval: 4 });

function tape(events: NightEvent[], o: Partial<TapeSummary> = {}): TapeSummary {
  return {
    duration: 7.2 * H, snoreEvents: 0, snoreMinutes: 0, pauses: 0, longestPause: 0, pausesPerHour: 0, loudestSnore: 0,
    clockStart: CLOCK, level: [],
    entries: events.map((event, i) => ({ id: `e${i}`, event, clipKey: event.kind === 'pause' ? `t/${i}` : undefined })),
    ...o,
  };
}

// 03:12:01 is 4 h 0 min 1 s after 23:12:00.
const T0312 = 4 * H + 1;

describe('doctorSummary sentences', () => {
  it('no pauses', () => {
    const d = doctorSummary(tape([]));
    expect(d.lines).toEqual(['Recorded 23:12 to 06:24 (7 h 12 min).', 'No steady snoring.', 'No possible breathing pauses.']);
    expect(d.pauses.longest).toBeNull();
    expect(d.busiest).toBeNull();
  });

  it('one pause', () => {
    const d = doctorSummary(tape([pause(H + 52 * 60, 18)]));
    expect(d.lines[2]).toBe('1 possible breathing pause, 18 s at 01:04. 0.1 per hour.');
    expect(d.lines).toHaveLength(3);
  });

  it('three pauses, longest, busiest hour and snoring', () => {
    const events = [snore(5400, 30), snore(5430, 30), pause(T0312, 27), pause(T0312 + 600, 15), pause(2 * H, 12)];
    const d = doctorSummary(tape(events, { snoreMinutes: 165, snoreEvents: 2 }));
    expect(d.lines[1]).toBe('Snoring in 165 min, 38% of the recording, longest run 00:42 to 00:43.');
    expect(d.lines[2]).toBe('3 possible breathing pauses, the longest 27 s at 03:12. 0.4 per hour.');
    expect(d.lines[3]).toBe('Most pauses in the 03:00 hour.');
    expect(d.pauses.longest).toEqual({ at: '03:12:01', seconds: 27 });
    expect(d.snoring.percent).toBe(38);
    expect(d.snoring.longest).toEqual({ start: '00:42', end: '00:43', minutes: 1 });
    expect(d.lines.join(' ')).not.toMatch(/apnea|AHI|diagnos|normal|dangerous|!/i);
  });
});

describe('doctorSummary numbers', () => {
  it('perHour is null under 2 h and a value over 2 h', () => {
    const short = doctorSummary(tape([pause(100)], { duration: 7199 }));
    expect(short.pauses.perHour).toBeNull();
    expect(short.lines[2]).toBe('1 possible breathing pause, 20 s at 23:13.');
    const long = doctorSummary(tape([pause(100), pause(900), pause(1500), pause(2000)], { duration: 8 * H }));
    expect(long.pauses.perHour).toBe(0.5);
  });

  it('cuts rows at maxRows and counts the rest', () => {
    const events = Array.from({ length: 25 }, (_, i) => pause(i * 300 + 10));
    const d = doctorSummary(tape(events));
    expect(d.pauses.count).toBe(25);
    expect(d.pauses.rows).toHaveLength(20);
    expect(d.pauses.more).toBe(5);
    expect(d.pauses.rows[0]).toMatchObject({ n: 1, at: '23:12:10', seconds: 20, clip: true });
    const small = doctorSummary(tape(events), { maxRows: 3 });
    expect(small.pauses.rows.map((r) => r.n)).toEqual([1, 2, 3]);
    expect(small.pauses.more).toBe(22);
  });

  it('percent is 0 when duration is 0', () => {
    expect(doctorSummary(tape([], { duration: 0, snoreMinutes: 5 })).snoring.percent).toBe(0);
  });

  it('reports a missed note from gaps', () => {
    const d = doctorSummary(tape([], { gaps: [{ at: 100, dur: 100 }, { at: 900, dur: 140 }] }));
    expect(d.missed).toEqual({ seconds: 240, text: '4 min' });
    expect(d.lines[0]).toBe('Recorded 23:12 to 06:24 (7 h 12 min). About 4 min of the night was not recorded.');
    expect(doctorSummary(tape([], { gaps: [{ at: 1, dur: 30 }] })).missed).toBeNull();
  });

  it('picks the busiest hour, ties broken by snore minutes', () => {
    // Hour 23:00 holds 1 pause; hour 00:00 holds 1 pause plus snoring minutes.
    const events = [pause(60), pause(H), snore(H + 60), snore(H + 70)];
    const d = doctorSummary(tape(events));
    expect(d.hours[0].label).toBe('23:00');
    expect(d.busiest).toEqual({ label: '00:00', snoreMinutes: 1, pauses: 1 });
  });
});

describe('sample night', () => {
  vi.mock('../sample/clip-0312.mp3?url', () => ({ default: 'clip.mp3' }));
  it('has 3 pauses, longest 27 s at 03:12:01', async () => {
    const { sampleNight } = await import('../sample/sample');
    const d = doctorSummary(sampleNight().tape.summary);
    expect(d.pauses.count).toBe(3);
    expect(d.pauses.longest).toEqual({ at: '03:12:01', seconds: 27 });
    expect(d.lines.length).toBeGreaterThanOrEqual(3);
  });
});
