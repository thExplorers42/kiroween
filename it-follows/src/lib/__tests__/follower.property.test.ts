import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildTrail, msPerDay, pointAt, simulate } from '../follower';
import type { Pt, Stall, Walk } from '../types';

const RUNS = { numRuns: 200 };
const EPS = 1e-6;
const T0 = 1_700_000_000_000;

// A walk spec is generated relative to the previous walk, so walks never overlap.
const gpsSpec = fc.record({
  kind: fc.constant('gps' as const),
  gap: fc.integer({ min: 1, max: 3 * msPerDay }),
  duration: fc.integer({ min: 60_000, max: 3 * 3_600_000 }),
  distance: fc.integer({ min: 20, max: 8000 }),
  steps: fc.array(
    fc.record({ dlon: fc.integer({ min: -30, max: 30 }), dlat: fc.integer({ min: -30, max: 30 }) }),
    { minLength: 1, maxLength: 39 },
  ),
  lon: fc.integer({ min: -3300, max: -3100 }),
  lat: fc.integer({ min: 55900, max: 56000 }),
});
const manualSpec = fc.record({
  kind: fc.constant('manual' as const),
  gap: fc.integer({ min: 1, max: 3 * msPerDay }),
  duration: fc.constant(0),
  distance: fc.integer({ min: 20, max: 8000 }),
  steps: fc.constant([] as { dlon: number; dlat: number }[]),
  lon: fc.constant(0),
  lat: fc.constant(0),
});

type GpsSpec = typeof gpsSpec extends fc.Arbitrary<infer A> ? A : never;
type ManualSpec = typeof manualSpec extends fc.Arbitrary<infer A> ? A : never;
type Spec = GpsSpec | ManualSpec;

function toWalks(specs: Spec[]): Walk[] {
  let cursor = T0;
  return specs.map((s, i) => {
    const start = cursor + s.gap;
    const end = start + s.duration;
    cursor = end;
    let points: Pt[] = [];
    if (s.kind === 'gps') {
      let lon = s.lon / 1000;
      let lat = s.lat / 1000;
      const n = s.steps.length + 1;
      points = [[lon, lat, start]];
      s.steps.forEach((d, k) => {
        lon += d.dlon / 10000;
        lat += d.dlat / 10000;
        points.push([lon, lat, start + Math.round(((k + 1) / (n - 1)) * s.duration)]);
      });
    }
    return {
      id: `w${i}`, start, end, points, distance: s.distance,
      steps: Math.round(s.distance / 0.74), stepSource: s.kind === 'gps' ? 'estimate' : 'manual',
    };
  });
}

const walksArb = fc.array(fc.oneof(gpsSpec, manualSpec), { minLength: 1, maxLength: 12 }).map(toWalks);
const paceArb = fc.integer({ min: 500, max: 20_000 });
const stallsArb = fc.array(
  fc.record({
    at: fc.integer({ min: 0, max: 40 * msPerDay }).map((x) => T0 + x),
    duration: fc.integer({ min: 1, max: 2 * msPerDay }),
    reason: fc.constantFrom('shook-off' as const, 'rest-day' as const),
  }),
  { maxLength: 4 },
) as fc.Arbitrary<Stall[]>;
/** Offset from before the first walk to 30 days after the last, as a fraction of that span. */
const fracArb = fc.double({ min: 0, max: 1, noNaN: true });
const timeIn = (walks: Walk[], f: number) => {
  const lo = walks[0].start - msPerDay;
  const hi = walks[walks.length - 1].end + 30 * msPerDay;
  return Math.round(lo + f * (hi - lo));
};
const completed = (walks: Walk[], t: number) => walks.filter((w) => w.end <= t).reduce((a, w) => a + w.distance, 0);

describe('follower properties', () => {
  it('P1 never passes you', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, (walks, stalls, pace, f) => {
      const t = timeIn(walks, f);
      const s = simulate(buildTrail(walks), stalls, pace, t);
      expect(s.itDist).toBeLessThanOrEqual(completed(walks, t) + EPS);
    }), RUNS);
  });

  it('P2 lead is never negative', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, (walks, stalls, pace, f) => {
      const s = simulate(buildTrail(walks), stalls, pace, timeIn(walks, f));
      expect(s.lead).toBeGreaterThanOrEqual(0);
      expect(s.lead).toBe(Math.max(0, s.youDist - s.itDist));
    }), RUNS);
  });

  it('P3 itDist is monotone in time', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, fracArb, (walks, stalls, pace, a, b) => {
      const trail = buildTrail(walks);
      const [t1, t2] = [timeIn(walks, Math.min(a, b)), timeIn(walks, Math.max(a, b))];
      expect(simulate(trail, stalls, pace, t1).itDist).toBeLessThanOrEqual(simulate(trail, stalls, pace, t2).itDist + EPS);
    }), RUNS);
  });

  it('P4 never faster than pace', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, fracArb, (walks, stalls, pace, a, b) => {
      const trail = buildTrail(walks);
      const [t1, t2] = [timeIn(walks, Math.min(a, b)), timeIn(walks, Math.max(a, b))];
      const gain = simulate(trail, stalls, pace, t2).itDist - simulate(trail, stalls, pace, t1).itDist;
      expect(gain).toBeLessThanOrEqual((pace / msPerDay) * (t2 - t1) + EPS);
    }), RUNS);
  });

  it('P5 deterministic and independent of walk order', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, fc.integer(), (walks, stalls, pace, f, seed) => {
      const t = timeIn(walks, f);
      const shuffled = [...walks].sort((x, y) => ((x.start * 31 + seed) % 97) - ((y.start * 31 + seed) % 97));
      const a = simulate(buildTrail(walks), stalls, pace, t);
      expect(simulate(buildTrail(walks), stalls, pace, t)).toEqual(a);
      expect(simulate(buildTrail(shuffled), stalls, pace, t)).toEqual(a);
    }), RUNS);
  });

  it('P6 a stall freezes It', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, fracArb, fc.nat(3), (walks, stalls, pace, a, b, which) => {
      fc.pre(stalls.length > 0);
      const s = stalls[which % stalls.length];
      const t1 = s.at + Math.floor(Math.min(a, b) * (s.duration - 1));
      const t2 = s.at + Math.floor(Math.max(a, b) * (s.duration - 1));
      const trail = buildTrail(walks);
      expect(simulate(trail, stalls, pace, t2).itDist).toBeCloseTo(simulate(trail, stalls, pace, t1).itDist, 6);
    }), RUNS);
  });

  it('P7 caught means at the end of the completed trail', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, (walks, stalls, pace, f) => {
      const t = timeIn(walks, f);
      const s = simulate(buildTrail(walks), stalls, pace, t);
      if (s.caught) {
        expect(completed(walks, t) - s.itDist).toBeLessThanOrEqual(0.5);
        expect(s.eta).toBe(0);
      }
    }), RUNS);
  });

  it('P8 trail length is the sum of walk distances', () => {
    fc.assert(fc.property(walksArb, (walks) => {
      const total = walks.reduce((a, w) => a + w.distance, 0);
      expect(buildTrail(walks).total).toBeCloseTo(total, 6);
    }), RUNS);
  });

  it('P9 pointAt stays on the trail', () => {
    fc.assert(fc.property(walksArb, fracArb, (walks, f) => {
      const trail = buildTrail(walks);
      const p = pointAt(trail, f * trail.total);
      if (!p || p.offMap) return;
      const pts = trail.walks[p.walkIndex].points;
      const [x, y] = p.lonLat;
      const e = 1e-9;
      const inBox = pts.some((a, i) => {
        const b = pts[Math.min(i + 1, pts.length - 1)];
        return x >= Math.min(a[0], b[0]) - e && x <= Math.max(a[0], b[0]) + e
          && y >= Math.min(a[1], b[1]) - e && y <= Math.max(a[1], b[1]) + e;
      });
      expect(inBox).toBe(true);
    }), RUNS);
  });

  it('P10 offMap is true exactly inside manual walks', () => {
    fc.assert(fc.property(walksArb, fracArb, (walks, f) => {
      const trail = buildTrail(walks);
      const d = f * trail.total;
      const p = pointAt(trail, d);
      const wi = trail.cumEnd.findIndex((c) => d <= c);
      const prev = wi > 0 ? trail.cumEnd[wi - 1] : 0;
      // Walk boundaries are shared by two walks; only test strict interiors.
      fc.pre(d > prev && d < trail.cumEnd[wi]);
      const manual = trail.walks[wi].points.length === 0;
      const anyGps = trail.walks.some((w) => w.points.length > 0);
      if (!anyGps) expect(p).toBeNull();
      else expect(p!.offMap).toBe(manual);
    }), RUNS);
  });
});
