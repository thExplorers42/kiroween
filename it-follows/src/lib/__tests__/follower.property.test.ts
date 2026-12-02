import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildTrail, msPerDay, originAfterImport, pointAt, simulate, userDistanceAt, type FollowerState, type Trail } from '../follower';
import type { Origin, Pt, Stall, Walk } from '../types';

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

/**
 * Frozen copy of `simulate` from before the origin was added. Do not edit.
 * Property O1 compares the live function (no origin) against it.
 */
function legacyCompleted(trail: Trail, t: number): number {
  let d = 0;
  for (let i = 0; i < trail.walks.length; i++) {
    if (trail.walks[i].end <= t) d = trail.cumEnd[i];
    else break;
  }
  return d;
}
function legacySimulate(trail: Trail, stalls: Stall[], paceMPerDay: number, now: number): FollowerState {
  const v = paceMPerDay / msPerDay;
  const youDist = userDistanceAt(trail, now);
  const first = trail.walks[0];
  if (!first || first.end > now) {
    return {
      itDist: 0, youDist, lead: youDist, caught: false, caughtSince: null,
      catches: 0, eta: v > 0 ? youDist / v : Infinity, stalledUntil: null, speed: v,
    };
  }
  const t0 = first.end;
  const ev = new Set<number>();
  for (const w of trail.walks) if (w.end > t0 && w.end < now) ev.add(w.end);
  for (const s of stalls) {
    if (s.at > t0 && s.at < now) ev.add(s.at);
    const e = s.at + s.duration;
    if (e > t0 && e < now) ev.add(e);
  }
  ev.add(now);
  const times = [...ev].sort((a, b) => a - b);
  const stalledAt = (t: number) => stalls.some((s) => t >= s.at && t < s.at + s.duration);
  let f = 0;
  let t = t0;
  let L = trail.cumEnd[0];
  let caught = false;
  let caughtSince: number | null = null;
  let catches = 0;
  for (const e of times) {
    const dt = e - t;
    if (dt > 0 && !stalledAt(t)) {
      const room = L - f;
      if (room <= v * dt) {
        if (!caught) {
          caught = true;
          catches++;
          caughtSince = t + (v > 0 ? room / v : 0);
        }
        f = L;
      } else {
        f += v * dt;
      }
    }
    t = e;
    const Lnew = legacyCompleted(trail, e);
    if (Lnew > L + 0.5) {
      L = Lnew;
      if (caught && L - f > 0.5) {
        caught = false;
        caughtSince = null;
      }
    }
  }
  const stall = stalls.find((s) => now >= s.at && now < s.at + s.duration);
  const stalledUntil = stall ? stall.at + stall.duration : null;
  const lead = Math.max(0, youDist - f);
  const eta = caught ? 0 : (v > 0 ? lead / v : Infinity) + (stalledUntil ? stalledUntil - now : 0);
  return { itDist: f, youDist, lead, caught, caughtSince, catches, eta, stalledUntil, speed: v };
}

describe('origin preservation', () => {
  it('O1 without an origin the output equals the frozen legacy simulate', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, (walks, stalls, pace, f) => {
      const t = timeIn(walks, f);
      const trail = buildTrail(walks);
      // Compare every field the legacy engine returns; later additive fields (stallReason) are not part of the old contract.
      const { stallReason: _reason, ...now } = simulate(trail, stalls, pace, t, undefined);
      void _reason;
      expect(now).toEqual(legacySimulate(trail, stalls, pace, t));
    }), RUNS);
  });
});

const originArb = fc.tuple(fracArb, fracArb);
const mkOrigin = (walks: Walk[], [a, b]: [number, number]): Origin => {
  const at = timeIn(walks, a);
  return { at, dist: b * completed(walks, at) };
};
const maskArb = fc.array(fc.boolean(), { minLength: 12, maxLength: 12 });
const inProgress = (walks: Walk[], t: number) => walks.some((w) => w.start <= t && w.end > t);
const catchesOf = (walks: Walk[], stalls: Stall[], pace: number, now: number) =>
  walks.length ? simulate(buildTrail(walks), stalls, pace, now).catches : 0;

describe('origin properties', () => {
  it('O2 not caught at the origin from an import', () => {
    fc.assert(fc.property(walksArb, maskArb, stallsArb, paceArb, fracArb, (walks, mask, stalls, pace, f) => {
      const now = timeIn(walks, f);
      const imported = walks.filter((_, i) => mask[i]);
      const before = walks.filter((_, i) => !mask[i]);
      const all = [...before, ...imported];
      fc.pre(completed(all, now) > 0);
      const o = originAfterImport({ walksBefore: before, imported, stalls, pace, now });
      const s = simulate(buildTrail(all), stalls, pace, o.at, o);
      expect(s.caught).toBe(false);
      expect(s.catches).toBe(catchesOf(before, stalls, pace, now));
      expect(s.lead).toBeGreaterThan(0);
    }), RUNS);
  });

  it('O3 catches only after the origin', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, originArb, fracArb, fracArb, (walks, stalls, pace, oa, a, b) => {
      const o = mkOrigin(walks, oa);
      const trail = buildTrail(walks);
      const [t1, t2] = [Math.min(a, b), Math.max(a, b)].map((x) => Math.max(o.at, timeIn(walks, x)));
      const s1 = simulate(trail, stalls, pace, t1, o);
      const s2 = simulate(trail, stalls, pace, t2, o);
      expect(simulate(trail, stalls, pace, o.at, o).catches).toBeLessThanOrEqual(1);
      for (const s of [s1, s2]) if (s.caughtSince !== null) expect(s.caughtSince).toBeGreaterThanOrEqual(o.at);
      expect(s2.catches).toBeGreaterThanOrEqual(s1.catches);
    }), RUNS);
  });

  it('O4 import lead formula', () => {
    fc.assert(fc.property(walksArb, maskArb, stallsArb, paceArb, fracArb, (walks, mask, stalls, pace, f) => {
      const now = timeIn(walks, f);
      fc.pre(!inProgress(walks, now));
      const imported = walks.filter((_, i) => mask[i]);
      const before = walks.filter((_, i) => !mask[i]);
      const all = [...before, ...imported];
      const o = originAfterImport({ walksBefore: before, imported, stalls, pace, now });
      const leadBefore = before.length ? simulate(buildTrail(before), stalls, pace, now).lead : 0;
      const total = completed(all, now);
      const after = simulate(buildTrail(all), stalls, pace, now, o);
      expect(Math.abs(after.lead - Math.min(total, Math.max(leadBefore, pace / 24)))).toBeLessThan(1e-6);
    }), RUNS);
  });

  it('O5 import never closes the gap', () => {
    fc.assert(fc.property(walksArb, maskArb, stallsArb, paceArb, fracArb, (walks, mask, stalls, pace, f) => {
      const now = timeIn(walks, f);
      fc.pre(!inProgress(walks, now));
      const imported = walks.filter((_, i) => mask[i]);
      const before = walks.filter((_, i) => !mask[i]);
      fc.pre(before.length > 0);
      const o = originAfterImport({ walksBefore: before, imported, stalls, pace, now });
      const b = simulate(buildTrail(before), stalls, pace, now);
      const a = simulate(buildTrail([...before, ...imported]), stalls, pace, now, o);
      expect(a.lead).toBeGreaterThanOrEqual(b.lead - 1e-6);
      expect(a.lead).toBeLessThanOrEqual(Math.max(b.lead, pace / 24) + 1e-6);
    }), RUNS);
  });

  it('O6 an import that goes to the front never catches', () => {
    fc.assert(fc.property(walksArb, fc.nat(11), stallsArb, paceArb, fracArb, (walks, k, stalls, pace, f) => {
      const now = timeIn(walks, f);
      const sorted = [...walks].sort((x, y) => x.start - y.start);
      const n = (k % sorted.length) + 1;
      const imported = sorted.slice(0, n);
      const before = sorted.slice(n);
      fc.pre(imported.every((w) => w.end <= now) && completed(sorted, now) > 0);
      const o = originAfterImport({ walksBefore: before, imported, stalls, pace, now });
      const s = simulate(buildTrail(sorted), stalls, pace, now, o);
      expect(s.catches).toBe(catchesOf(before, stalls, pace, now));
      expect(s.caught).toBe(false);
    }), RUNS);
  });

  it('O7 deterministic and independent of walk order, with an origin', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, originArb, fracArb, fc.integer(), (walks, stalls, pace, oa, f, seed) => {
      const o = mkOrigin(walks, oa);
      const t = timeIn(walks, f);
      const shuffled = [...walks].sort((x, y) => ((x.start * 31 + seed) % 97) - ((y.start * 31 + seed) % 97));
      const a = simulate(buildTrail(walks), stalls, pace, t, o);
      expect(simulate(buildTrail(walks), stalls, pace, t, o)).toEqual(a);
      expect(simulate(buildTrail(shuffled), stalls, pace, t, o)).toEqual(a);
    }), RUNS);
  });

  it('O8 engine rules hold after the origin', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, originArb, fracArb, fracArb, (walks, stalls, pace, oa, a, b) => {
      const o = mkOrigin(walks, oa);
      const trail = buildTrail(walks);
      const [t1, t2] = [Math.min(a, b), Math.max(a, b)].map((x) => Math.max(o.at, timeIn(walks, x)));
      const s1 = simulate(trail, stalls, pace, t1, o);
      const s2 = simulate(trail, stalls, pace, t2, o);
      expect(s2.itDist).toBeLessThanOrEqual(completed(walks, t2) + EPS);
      expect(s2.lead).toBe(Math.max(0, s2.youDist - s2.itDist));
      expect(s1.itDist).toBeLessThanOrEqual(s2.itDist + EPS);
      expect(s2.itDist - s1.itDist).toBeLessThanOrEqual((pace / msPerDay) * (t2 - t1) + EPS);
    }), RUNS);
  });

  it('O8b a stall freezes It after the origin', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, originArb, fracArb, fracArb, fc.nat(3), (walks, stalls, pace, oa, a, b, which) => {
      fc.pre(stalls.length > 0);
      const o = mkOrigin(walks, oa);
      const s = stalls[which % stalls.length];
      const t1 = s.at + Math.floor(Math.min(a, b) * (s.duration - 1));
      const t2 = s.at + Math.floor(Math.max(a, b) * (s.duration - 1));
      fc.pre(t1 >= o.at);
      const trail = buildTrail(walks);
      expect(simulate(trail, stalls, pace, t2, o).itDist).toBeCloseTo(simulate(trail, stalls, pace, t1, o).itDist, 6);
    }), RUNS);
  });

  it('O9 an out-of-range dist behaves as the clamped value', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, fracArb, fracArb, (walks, stalls, pace, fa, f) => {
      const at = timeIn(walks, fa);
      const t = Math.max(at, timeIn(walks, f));
      const trail = buildTrail(walks);
      const L0 = completed(walks, at);
      expect(simulate(trail, stalls, pace, t, { at, dist: L0 + 1e9 })).toEqual(simulate(trail, stalls, pace, t, { at, dist: L0 }));
      expect(simulate(trail, stalls, pace, t, { at, dist: -5 })).toEqual(simulate(trail, stalls, pace, t, { at, dist: 0 }));
    }), RUNS);
  });

  it('O10 pinned before the origin', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, originArb, fracArb, (walks, stalls, pace, oa, f) => {
      const o = { ...mkOrigin(walks, oa), catches: 3 };
      const t = timeIn(walks, f);
      fc.pre(t < o.at);
      const s = simulate(buildTrail(walks), stalls, pace, t, o);
      expect(s.caught).toBe(false);
      expect(s.catches).toBe(3);
      expect(s.itDist).toBeLessThanOrEqual(o.dist + EPS);
    }), RUNS);
  });

  it('O11 catches never decrease across an import', () => {
    fc.assert(fc.property(walksArb, maskArb, stallsArb, paceArb, fracArb, (walks, mask, stalls, pace, f) => {
      const now = timeIn(walks, f);
      fc.pre(!inProgress(walks, now));
      const imported = walks.filter((_, i) => mask[i]);
      const before = walks.filter((_, i) => !mask[i]);
      const o = originAfterImport({ walksBefore: before, imported, stalls, pace, now });
      const a = simulate(buildTrail([...before, ...imported]), stalls, pace, now, o);
      expect(a.catches).toBeGreaterThanOrEqual(catchesOf(before, stalls, pace, now));
    }), RUNS);
  });

  it('O12 importing, then importing nothing, changes nothing', () => {
    fc.assert(fc.property(walksArb, maskArb, stallsArb, paceArb, fracArb, (walks, mask, stalls, pace, f) => {
      const now = timeIn(walks, f);
      fc.pre(!inProgress(walks, now));
      const imported = walks.filter((_, i) => mask[i]);
      const before = walks.filter((_, i) => !mask[i]);
      const all = [...before, ...imported];
      const o1 = originAfterImport({ walksBefore: before, imported, stalls, pace, now });
      const o2 = originAfterImport({ walksBefore: all, imported: [], stalls, pace, now, originBefore: o1 });
      const a = simulate(buildTrail(all), stalls, pace, now, o1);
      const b = simulate(buildTrail(all), stalls, pace, now, o2);
      expect(b.lead).toBeCloseTo(a.lead, 6);
      expect(b.itDist).toBeCloseTo(a.itDist, 6);
      expect(b.caught).toBe(a.caught);
      expect(b.catches).toBe(a.catches);
    }), RUNS);
  });

  it('O13 an origin without catches counts as catches: 0', () => {
    fc.assert(fc.property(walksArb, stallsArb, paceArb, originArb, fracArb, (walks, stalls, pace, oa, f) => {
      const o = mkOrigin(walks, oa);
      const t = timeIn(walks, f);
      const trail = buildTrail(walks);
      expect(simulate(trail, stalls, pace, t, o)).toEqual(simulate(trail, stalls, pace, t, { ...o, catches: 0 }));
      expect(simulate(trail, stalls, pace, t, { ...o, catches: 2 }).catches).toBe(simulate(trail, stalls, pace, t, o).catches + 2);
    }), RUNS);
  });
});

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
