import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { echoOpacity, echoStrength, vignetteOpacity, vignetteVisible } from '../ladder';
import type { HauntTier } from '../tier';

const H = 3_600_000;
const eta = fc.oneof(fc.double({ min: -10 * H, max: 100 * H, noNaN: true }), fc.constant(NaN), fc.constant(Infinity), fc.constant(0), fc.constant(12 * H), fc.constant(36 * H));

describe('ladder properties', () => {
  it('P5 echo strength: range, endpoints, band, monotone', () => {
    fc.assert(
      fc.property(eta, (e) => {
        const s = echoStrength(e);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(1);
        if (Number.isNaN(e) || e === Infinity || e >= 36 * H) expect(s).toBe(0);
        else if (e <= 12 * H) expect(s).toBe(1);
        else expect(s).toBeCloseTo((36 * H - e) / (24 * H), 9);
      }),
      { numRuns: 300 },
    );
    fc.assert(
      fc.property(fc.double({ min: -H, max: 80 * H, noNaN: true }), fc.double({ min: -H, max: 80 * H, noNaN: true }), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(echoStrength(lo)).toBeGreaterThanOrEqual(echoStrength(hi));
      }),
    );
  });

  it('P6 echo opacity is 0.35 times strength', () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (s) => {
        expect(echoOpacity(s)).toBeCloseTo(s * 0.35, 12);
        expect(echoOpacity(s)).toBeLessThanOrEqual(0.35);
      }),
    );
  });

  it('P9 vignette gating', () => {
    fc.assert(
      fc.property(
        fc.record({
          tier: fc.constantFrom<HauntTier>('full', 'calm', 'off'),
          etaMs: eta,
          caught: fc.boolean(),
          onMap: fc.boolean(),
          hasUserPoint: fc.boolean(),
          bearingDeg: fc.oneof(fc.double({ min: -720, max: 720, noNaN: true }), fc.constant(NaN)),
        }),
        (i) => {
          const want = i.tier === 'full' && i.etaMs < 12 * H && !i.caught && i.onMap && i.hasUserPoint && !Number.isNaN(i.bearingDeg);
          expect(vignetteVisible(i)).toBe(want);
        },
      ),
      { numRuns: 400 },
    );
  });

  it('P10 vignette opacity: range, endpoints, non-increasing', () => {
    fc.assert(
      fc.property(eta, (e) => {
        const o = vignetteOpacity(e);
        expect(o).toBeGreaterThanOrEqual(0);
        expect(o).toBeLessThanOrEqual(0.85);
        if (e >= 12 * H) expect(o).toBe(0);
        if (e <= 0) expect(o).toBe(0.85);
      }),
    );
    fc.assert(
      fc.property(fc.double({ min: -H, max: 20 * H, noNaN: true }), fc.double({ min: -H, max: 20 * H, noNaN: true }), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(vignetteOpacity(lo)).toBeGreaterThanOrEqual(vignetteOpacity(hi));
      }),
    );
  });
});
