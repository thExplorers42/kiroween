import { describe, expect, it } from 'vitest';
import { EventDetector, findPeaks, gaussian, median, mulberry32, percentile, RollingPercentile, spectralPeak } from '../src';

describe('findPeaks', () => {
  it('finds one peak per cycle of a 1.25 Hz wave with a refractory period', () => {
    const fs = 30, n = fs * 20;
    const x = Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * 1.25 * i / fs) + 0.3 * Math.sin(2 * Math.PI * 2.5 * i / fs + 1));
    const peaks = findPeaks(x, { fs, refractory: 0.3 });
    expect(peaks.length).toBeGreaterThanOrEqual(24);
    expect(peaks.length).toBeLessThanOrEqual(25);
    const ibis = peaks.slice(1).map((p, i) => p.t - peaks[i].t);
    expect(60 / median(ibis)).toBeCloseTo(75, 0);
  });
  it('ignores small ripples below the adaptive threshold', () => {
    const fs = 30;
    const x = Array.from({ length: fs * 10 }, (_, i) => (i % 30 === 0 ? 1 : 0.05 * Math.sin(i)));
    // 10 spikes; the one at t=0 has no left neighbourhood, so 9 are confirmable.
    expect(findPeaks(x, { fs, refractory: 0.3 }).length).toBe(9);
  });
});

describe('spectralPeak', () => {
  it('locates a 1.1 Hz tone within 0.02 Hz from 10 s of data', () => {
    const fs = 30;
    const x = Array.from({ length: 300 }, (_, i) => Math.sin(2 * Math.PI * 1.1 * i / fs));
    const p = spectralPeak(x, fs, 0.7, 3.5)!;
    expect(Math.abs(p.freq - 1.1)).toBeLessThan(0.02);
    expect(p.snr).toBeGreaterThan(10);
  });
});

describe('EventDetector', () => {
  it('emits an event with hysteresis, bridging short dips', () => {
    const d = new EventDetector({ on: 10, off: 6, minDuration: 0.5, maxDuration: 5, bridge: 0.3 });
    const scores = [0, 12, 12, 7, 2, 12, 12, 8, 0, 0, 0, 0, 0];
    const events = scores.map((s, i) => d.push(i * 0.1, s)).filter(Boolean);
    expect(events).toHaveLength(1);
    expect(events[0]!.start).toBeCloseTo(0.1);
    expect(events[0]!.end).toBeCloseTo(0.7);
  });
  it('drops events that are too short or too long', () => {
    const d = new EventDetector({ on: 1, off: 1, minDuration: 1, maxDuration: 2 });
    const short = [1, 1, 0, 0].map((s, i) => d.push(i * 0.1, s)).filter(Boolean);
    expect(short).toHaveLength(0);
    for (let i = 0; i < 40; i++) d.push(1 + i * 0.1, 1);
    expect(d.push(5.2, 0)).toBeNull();
  });
});

describe('RollingPercentile', () => {
  it('tracks the noise floor, not the bursts', () => {
    const r = new RollingPercentile(100, 0.2);
    for (let i = 0; i < 100; i++) r.push(i % 10 === 0 ? -10 : -60);
    expect(r.value).toBe(-60);
  });
});

describe('percentile', () => {
  it('returns the nearest-rank value at 0, 50 and 100', () => {
    const xs = Array.from({ length: 11 }, (_, i) => i + 1);
    expect(percentile(xs, 0)).toBe(1);
    expect(percentile(xs, 50)).toBe(6);
    expect(percentile(xs, 100)).toBe(11);
  });
  it('finds the 90th percentile of 0..100 and clamps out-of-range p', () => {
    const xs = Array.from({ length: 101 }, (_, i) => i);
    expect(percentile(xs, 90)).toBe(90);
    expect(percentile(xs, -5)).toBe(0);
    expect(percentile(xs, 150)).toBe(100);
  });
  it('ignores input order, leaves the input alone and accepts typed arrays', () => {
    const rand = mulberry32(3);
    const xs = Float64Array.from({ length: 200 }, () => gaussian(rand));
    const copy = Float64Array.from(xs);
    const sorted = Array.from(xs).sort((a, b) => a - b);
    expect(percentile(xs, 25)).toBe(sorted[Math.round(0.25 * 199)]);
    expect(xs).toEqual(copy);
  });
  it('is NaN for an empty input', () => {
    expect(percentile([], 50)).toBeNaN();
  });
});
