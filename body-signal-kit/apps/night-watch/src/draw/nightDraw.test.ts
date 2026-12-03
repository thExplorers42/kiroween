import { describe, expect, it } from 'vitest';
import {
  barsPath, bracketPath, clockAt, density, fmtDur, hourTicks, levelPath, palettes, roughEllipse, roughLine,
  specRange, spectrogramPixels, stretches, wavePaths, xAt,
  type NightEventLike, type Spec, type Wave,
} from './nightDraw';

const cs = new Date(2026, 11, 1, 23, 12, 0).getTime();

/** All numbers in a path string. */
const nums = (d: string): number[] => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('clock', () => {
  it('formats local wall-clock time', () => {
    expect(clockAt(cs, 0)).toBe('23:12:00');
    expect(clockAt(cs, 14401.6)).toBe('03:12:01');
    expect(clockAt(cs, 14401.6, { seconds: false })).toBe('03:12');
    expect(clockAt(cs, 14401.6, { ampm: true })).toBe('3:12 AM');
    expect(clockAt(cs, 0, { ampm: true })).toBe('11:12 PM');
    expect(clockAt(cs, 0, { ampm: true, seconds: true })).toBe('11:12:00 PM');
  });

  it('lists whole hours inside the window', () => {
    const ticks = hourTicks(cs, 0, 25920);
    expect(ticks.map((t) => t.label)).toEqual(['00', '01', '02', '03', '04', '05', '06']);
    expect(ticks[0]).toMatchObject({ t: 2880, clock: '00:00', ampm: '12 AM' });
    expect(ticks[3].ampm).toBe('3 AM');
    expect(hourTicks(cs, 4000, 4300)).toHaveLength(0);
  });

  it('maps seconds to pixels', () => {
    expect(xAt(50, 200, 0, 100)).toBe(100);
    expect(xAt(150, 200, 100, 200)).toBe(100);
  });
});

describe('fmtDur', () => {
  it('formats durations', () => {
    expect(fmtDur(9900)).toBe('2 h 45 m');
    expect(fmtDur(27.4)).toBe('27.4 s');
    expect(fmtDur(27)).toBe('27 s');
    expect(fmtDur(2760)).toBe('46 m');
  });
});

describe('waveform paths', () => {
  const wave: Wave = {
    step: 1,
    peak: Array.from({ length: 100 }, (_, i) => (i % 10) / 10),
    rms: Array.from({ length: 100 }, (_, i) => (i % 10) / 20),
  };
  const empty: Wave = { step: 1, peak: [], rms: [] };
  const zeros: Wave = { step: 1, peak: new Array(50).fill(0), rms: new Array(50).fill(0) };

  it('has no NaN and stays inside the box', () => {
    for (const w of [wave, empty, zeros]) {
      for (const mirror of [true, false]) {
        const p = wavePaths(w, { width: 80, height: 40, mirror });
        for (const d of [p.peak, p.rms]) {
          expect(d).not.toContain('NaN');
          expect(d.startsWith('M')).toBe(true);
          const ys = nums(d.replace(/[ML]/g, ' ')).filter((_, i) => i % 2 === 1);
          expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
          expect(Math.max(...ys)).toBeLessThanOrEqual(40);
        }
      }
      expect(barsPath(w, { width: 60, height: 30 })).not.toContain('NaN');
    }
  });
});

describe('levelPath', () => {
  it('stays inside the box', () => {
    const level: [number, number][] = [[0, 5], [10, 90], [20, -4], [30, 20], [500, 10]];
    const d = levelPath(level, { width: 100, height: 50, from: 0, to: 40 });
    expect(d.startsWith('M')).toBe(true);
    const n = nums(d);
    expect(Math.min(...n)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...n)).toBeLessThanOrEqual(100);
    expect(d).not.toContain('NaN');
    expect(levelPath([], { width: 100, height: 50, from: 0, to: 40 })).toBe('');
  });
});

describe('events', () => {
  const ev = (start: number, end: number, kind = 'snore', peakExcess = 10): NightEventLike => ({ kind, start, end, peakExcess });

  it('merges close events and drops short stretches', () => {
    const events = [ev(0, 5, 'snore', 10), ev(60, 100, 'snore', 20), ev(150, 200, 'snore', 15), ev(1000, 1005), ev(300, 310, 'pause')];
    events.sort((a, b) => a.start - b.start);
    const s = stretches(events, { gap: 90, min: 120 });
    expect(s).toEqual([{ start: 0, end: 200, count: 3, peak: 20 }]);
  });

  it('density sums to matching events in range', () => {
    const events = [ev(5, 6), ev(15, 16), ev(95, 96), ev(150, 151), ev(20, 21, 'pause')];
    const d = density(events, { from: 0, to: 100, bins: 10 });
    expect(d).toHaveLength(10);
    expect(d.reduce((a, b) => a + b, 0)).toBe(3);
    expect(d[0]).toBe(1);
    expect(d[9]).toBe(1);
  });
});

describe('spectrogram', () => {
  const bands = [0, 100, 200, 300, 400];
  const loud = [60, 10, 10, 10];
  const spec: Spec = { step: 1, bands, db: [loud, loud, [], loud, loud] };

  it('specRange ignores empty columns and keeps hi > lo', () => {
    const r = specRange(spec, 0, 5);
    expect(r.lo).toBe(10);
    expect(r.hi).toBeGreaterThan(r.lo);
    const allEmpty = specRange({ step: 1, bands, db: [[], []] }, 0, 2);
    expect(allEmpty.hi).toBeGreaterThan(allEmpty.lo);
    const flat = specRange({ step: 1, bands, db: [[5, 5, 5, 5]] }, 0, 1);
    expect(flat.hi).toBeGreaterThan(flat.lo);
  });

  it('builds pixels with low band at the bottom', () => {
    const px = spectrogramPixels(spec, { from: 0, to: 5, palette: 'ir' });
    expect(px.width).toBe(5);
    expect(px.height).toBe(4);
    expect(px.data).toHaveLength(5 * 4 * 4);
    for (let i = 3; i < px.data.length; i += 4) expect(px.data[i]).toBe(255);
    const sum = (row: number, col: number): number => {
      const k = (row * px.width + col) * 4;
      return px.data[k] + px.data[k + 1] + px.data[k + 2];
    };
    expect(sum(px.height - 1, 0)).toBeGreaterThan(sum(0, 0));
    // empty column 2 is palette(0) everywhere
    const [r, g, b] = palettes.ir(0);
    for (let row = 0; row < px.height; row++) {
      const k = (row * px.width + 2) * 4;
      expect([px.data[k], px.data[k + 1], px.data[k + 2]]).toEqual([r, g, b]);
    }
    expect(px.sx).toBe(0);
    expect(px.sw).toBe(5);
  });

  it('crops to the requested range and handles zero columns', () => {
    const px = spectrogramPixels(spec, { from: 1.5, to: 3, palette: palettes.ink });
    expect(px.width).toBe(2);
    expect(px.sx).toBeCloseTo(0.5);
    const none = spectrogramPixels({ step: 1, bands, db: [] }, { from: 0, to: 10, palette: 'ir' });
    expect(none.width).toBe(0);
    expect(none.data).toHaveLength(0);
  });
});

describe('hand-drawn marks', () => {
  it('is deterministic per seed', () => {
    expect(roughLine(0, 0, 100, 20, { seed: 3 })).toBe(roughLine(0, 0, 100, 20, { seed: 3 }));
    expect(roughLine(0, 0, 100, 20, { seed: 3 })).not.toBe(roughLine(0, 0, 100, 20, { seed: 4 }));
    expect(roughEllipse(50, 50, 20, 10, { seed: 3 })).toBe(roughEllipse(50, 50, 20, 10, { seed: 3 }));
    expect(roughEllipse(50, 50, 20, 10, { seed: 3 })).not.toBe(roughEllipse(50, 50, 20, 10, { seed: 4 }));
    expect(roughEllipse(50, 50, 20, 10)).not.toContain('NaN');
  });

  it('bracketPath contains both ends', () => {
    const d = bracketPath(10, 90, 20);
    expect(d).toContain('M10 14V26');
    expect(d).toContain('M90 14V26');
    expect(d).toContain('M10 20H90');
  });
});
