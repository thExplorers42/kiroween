import { describe, expect, it } from 'vitest';
import { GapTracker, finalizeRecovered, isAbandoned, missedNote } from './recovery';

describe('GapTracker', () => {
  it('creates no gaps for steady input with 200 ms jitter', () => {
    const g = new GapTracker();
    for (let i = 0; i < 3600; i++) {
      const audioT = i * 0.1, jitter = (i % 2 ? 0.2 : -0.2);
      g.map(audioT, Math.max(0, audioT + jitter));
    }
    expect(g.gaps).toEqual([]);
    expect(g.missed).toBe(0);
  });
  it('records a 10 minute wall jump and shifts later times', () => {
    const g = new GapTracker();
    expect(g.map(100, 100)).toBe(100);
    const t = g.map(100.1, 700.1);
    expect(g.gaps).toHaveLength(1);
    expect(g.gaps[0].at).toBeCloseTo(100.1, 6);
    expect(g.gaps[0].dur).toBeCloseTo(600, 6);
    expect(t).toBeCloseTo(700.1, 6);
    expect(g.map(105, 705)).toBeCloseTo(705, 6);
    expect(g.offset).toBeCloseTo(600, 6);
    expect(g.missed).toBeCloseTo(600, 6);
  });
  it('ignores audio ahead of the wall clock', () => {
    const g = new GapTracker();
    expect(g.map(10, 5)).toBe(10);
    expect(g.gaps).toEqual([]);
  });
});

describe('missedNote', () => {
  it('is null below the threshold and reports total and longest above it', () => {
    expect(missedNote([])).toBeNull();
    expect(missedNote([{ at: 1, dur: 59 }])).toBeNull();
    const n = missedNote([{ at: 1, dur: 30 }, { at: 500, dur: 45 }]);
    expect(n?.total).toBe(75);
    expect(n?.longest).toEqual({ at: 500, dur: 45 });
    expect(missedNote([{ at: 0, dur: 20 }], 10)?.total).toBe(20);
  });
});

describe('isAbandoned', () => {
  it('flags stale or unsaved recordings only', () => {
    expect(isAbandoned({ status: 'recording', savedAt: 0, duration: 5 }, 40000)).toBe(true);
    expect(isAbandoned({ status: 'recording', savedAt: 20000, duration: 5 }, 40000)).toBe(false);
    expect(isAbandoned({ status: 'recording', duration: 5 }, 1)).toBe(true);
    expect(isAbandoned({ status: 'done', savedAt: 0, duration: 5 }, 1e9)).toBe(false);
    expect(isAbandoned({ savedAt: 0, duration: 5 }, 1e9)).toBe(false);
  });
});

describe('finalizeRecovered', () => {
  it('returns a new finished session without mutating the input', () => {
    const s = { id: 'a', startedAt: 1000, endedAt: 0, summary: { status: 'recording' as const, duration: 120, extra: 7 } };
    const r = finalizeRecovered(s);
    expect(r).not.toBe(s);
    expect(r.endedAt).toBe(121000);
    expect(r.summary).toEqual({ status: 'done', recovered: true, duration: 120, extra: 7 });
    expect(s.summary.status).toBe('recording');
    expect(s.endedAt).toBe(0);
  });
});
