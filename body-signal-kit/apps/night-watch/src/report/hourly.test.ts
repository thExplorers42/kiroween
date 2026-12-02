import { describe, expect, it } from 'vitest';
import type { TapeSummary } from '../app';
import type { NightEvent } from '../detector';
import { hourlyBins } from './hourly';

const snore = (start: number): NightEvent => ({ kind: 'snore', start, end: start + 1, peakExcess: 15 });
const pause = (start: number, duration = 20): NightEvent => ({ kind: 'pause', start, end: start + duration, duration, breathInterval: 4 });

function tape(clockStart: number, duration: number, events: NightEvent[]): TapeSummary {
  return {
    duration, snoreEvents: 0, snoreMinutes: 0, pauses: 0, longestPause: 0, pausesPerHour: 0, loudestSnore: 0,
    clockStart, level: [],
    entries: events.map((event, i) => ({ id: `e${i}`, event })),
  };
}

const at = (h: number, m: number) => new Date(2026, 0, 10, h, m, 0, 0).getTime();

describe('hourlyBins', () => {
  it('returns [] for a zero-length recording', () => {
    expect(hourlyBins(tape(at(23, 0), 0, []))).toEqual([]);
  });

  it('gives empty bins when there are no entries', () => {
    const bins = hourlyBins(tape(at(22, 0), 2 * 3600, []));
    expect(bins.map((b) => b.label)).toEqual(['22:00', '23:00']);
    expect(bins.every((b) => b.snores === 0 && b.snoreMinutes === 0 && b.pauses === 0)).toBe(true);
    expect(bins.map((b) => b.covered)).toEqual([3600, 3600]);
  });

  it('crosses midnight from 23:41', () => {
    const bins = hourlyBins(tape(at(23, 41), 80 * 60, []));
    expect(bins.map((b) => b.label)).toEqual(['23:00', '00:00', '01:00']);
    expect(bins.map((b) => b.covered)).toEqual([19 * 60, 3600, 1 * 60]);
  });

  it('counts clock minutes with at least 2 snores, in the right hour', () => {
    const start = at(23, 41);
    // 23:41:00-59 has 3 snores, 23:42 has 1, 00:00 minute (19 min in) has 2.
    const events = [snore(5), snore(20), snore(50), snore(70), snore(19 * 60 + 2), snore(19 * 60 + 30)];
    const bins = hourlyBins(tape(start, 80 * 60, events));
    expect(bins[0].snores).toBe(4);
    expect(bins[0].snoreMinutes).toBe(1);
    expect(bins[1].snores).toBe(2);
    expect(bins[1].snoreMinutes).toBe(1);
    expect(bins[2].snoreMinutes).toBe(0);
  });

  it('puts pauses in the hour they start', () => {
    const bins = hourlyBins(tape(at(23, 41), 80 * 60, [pause(10 * 60), pause(18 * 60 + 50), pause(30 * 60), pause(79 * 60)]));
    expect(bins.map((b) => b.pauses)).toEqual([2, 1, 1]);
  });

  it('makes one bin for a 4-minute recording', () => {
    const bins = hourlyBins(tape(at(2, 10), 240, [snore(10), snore(20), pause(100)]));
    expect(bins).toHaveLength(1);
    expect(bins[0]).toMatchObject({ label: '02:00', snores: 2, snoreMinutes: 1, pauses: 1, covered: 240 });
  });
});
