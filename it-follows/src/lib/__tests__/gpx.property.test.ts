// @vitest-environment happy-dom
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  candidatesToWalks, dedupeAcrossFiles, formatGpx, MAX_POINTS, MIN_WALK_DISTANCE_M, parseGpxFile,
  readTracks, simplify, WALKING_SPEED_LIMIT_MPS,
} from '../gpx';
import { buildTrail, simulate } from '../follower';
import { pathLength } from '../geo';
import { stepsFromDistance, walkTitle } from '../stats';
import { DEFAULT_SETTINGS } from '../types';
import type { Pt, Walk } from '../types';

const RUNS = { numRuns: 100 };
const T0 = Date.UTC(2026, 0, 1);
const NOW = Date.UTC(2026, 11, 31);
const M_PER_DEG = 111_195;

// ---- generators -----------------------------------------------------------

/** Time-ordered points with strictly ascending timestamps. */
const ptsArb = (minLength = 1, maxLength = 60): fc.Arbitrary<Pt[]> =>
  fc.record({
    lon: fc.double({ min: -3.3, max: -3.1, noNaN: true }),
    lat: fc.double({ min: 55.9, max: 56.0, noNaN: true }),
    steps: fc.array(
      fc.record({ dx: fc.integer({ min: -400, max: 400 }), dy: fc.integer({ min: -400, max: 400 }), dt: fc.integer({ min: 1, max: 600_000 }) }),
      { minLength: minLength - 1, maxLength: maxLength - 1 },
    ),
    t: fc.integer({ min: 0, max: 100_000_000 }),
  }).map(({ lon, lat, steps, t }) => {
    const out: Pt[] = [[lon, lat, T0 + t]];
    for (const s of steps) {
      const p = out[out.length - 1];
      out.push([p[0] + s.dx / (M_PER_DEG * Math.cos((lat * Math.PI) / 180)), p[1] + s.dy / M_PER_DEG, p[2] + s.dt]);
    }
    return out;
  });

const tolArb = fc.double({ min: 0.5, max: 60, noNaN: true });

interface TrackSpec { points: Pt[]; name?: string }
const trackArb: fc.Arbitrary<TrackSpec> = fc.record({
  points: ptsArb(2, 30),
  name: fc.option(fc.constantFrom('Morning loop', '   ', '', 'Canal'), { nil: undefined }),
});

function trkXml(t: TrackSpec): string {
  const pts = t.points
    .map((p) => `<trkpt lat="${p[1].toFixed(7)}" lon="${p[0].toFixed(7)}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`)
    .join('');
  return `<trk>${t.name !== undefined ? `<name>${t.name}</name>` : ''}<trkseg>${pts}</trkseg></trk>`;
}
const gpxXml = (tracks: TrackSpec[]) => `<gpx version="1.1">${tracks.map(trkXml).join('')}</gpx>`;
const baseOpts = { now: NOW, existingWalks: [] as Walk[], settings: DEFAULT_SETTINGS };
const parse = (tracks: TrackSpec[], existing: Walk[] = [], prefix = '') =>
  parseGpxFile(gpxXml(tracks), 'f.gpx', { ...baseOpts, existingWalks: existing, keyPrefix: prefix }).candidates ?? [];

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start <= b.end && b.start <= a.end;

/** A track heading north in fixed steps, with an east wobble small enough for simplification to drop. */
function northTrack(n: number, stepM: number, dtS: number, wobble: number[]): TrackSpec {
  const points: Pt[] = Array.from({ length: n }, (_, i) => [
    -3.19 + (wobble[i % wobble.length] ?? 0) / (M_PER_DEG * 0.56),
    55.95 + (i * stepM) / M_PER_DEG,
    T0 + i * dtS * 1000,
  ]);
  return { points };
}
const lengthOf = (t: TrackSpec) => {
  const read = readTracks(trkXml(t).replace('<trk>', '<gpx><trk>').replace('</trk>', '</trk></gpx>'));
  if (!('tracks' in read)) throw new Error('unreadable');
  return pathLength(read.tracks[0].points as Pt[]);
};
const speedOf = (t: TrackSpec) => {
  const pts = t.points;
  return lengthOf(t) / ((pts[pts.length - 1][2] - pts[0][2]) / 1000);
};

// ---- simplification -------------------------------------------------------

describe('gpx simplify properties', () => {
  // Feature: gpx-import, Property 4: Simplification preserves endpoints and timestamp order
  it('P4: keeps endpoints and returns an ordered subsequence', () => {
    fc.assert(
      fc.property(ptsArb(1, 80), tolArb, (pts, tol) => {
        const out = simplify(pts, tol, MAX_POINTS);
        expect(out[0]).toEqual(pts[0]);
        expect(out[out.length - 1]).toEqual(pts[pts.length - 1]);
        let j = 0;
        for (const p of out) {
          while (j < pts.length && pts[j] !== p) j++;
          expect(j).toBeLessThan(pts.length);
          j++;
        }
        for (let i = 1; i < out.length; i++) expect(out[i][2]).toBeGreaterThan(out[i - 1][2]);
      }),
      RUNS,
    );
  });

  // Feature: gpx-import, Property 5: Simplification is idempotent
  it('P5: simplifying twice gives the same points', () => {
    fc.assert(
      fc.property(ptsArb(1, 80), tolArb, (pts, tol) => {
        const once = simplify(pts, tol, MAX_POINTS);
        expect(simplify(once, tol, MAX_POINTS)).toEqual(once);
      }),
      RUNS,
    );
  });

  // Feature: gpx-import, Property 6: Simplification respects the point cap
  it('P6: never returns more than the cap', () => {
    fc.assert(
      fc.property(ptsArb(1, 80), fc.integer({ min: 2, max: 10 }), (pts, cap) => {
        expect(simplify(pts, 0.5, cap).length).toBeLessThanOrEqual(Math.max(cap, 2));
      }),
      RUNS,
    );
    const long: Pt[] = Array.from({ length: 4000 }, (_, i) => [-3.19 + Math.sin(i / 7) * 0.001, 55.95 + i * 0.00001, T0 + i * 1000]);
    expect(simplify(long, 5, MAX_POINTS).length).toBeLessThanOrEqual(MAX_POINTS);
  });
});

// ---- classification -------------------------------------------------------

describe('gpx classification properties', () => {
  // Feature: gpx-import, Property 1: Average speed rule partitions walks from runs/rides
  it('P1: too-fast exactly when the average speed is above 2.5 m/s', () => {
    fc.assert(
      fc.property(trackArb, (t) => {
        const c = parse([t])[0];
        const fast = speedOf(t) > WALKING_SPEED_LIMIT_MPS;
        expect(c.status === 'too-fast').toBe(fast);
      }),
      RUNS,
    );
  });

  // Feature: gpx-import, Property 2: Minimum distance rule
  it('P2: a slow track is too-short exactly when under 100 m', () => {
    const arb = fc.record({
      n: fc.integer({ min: 2, max: 12 }),
      step: fc.integer({ min: 8, max: 60 }),
      wobble: fc.array(fc.integer({ min: -2, max: 2 }), { minLength: 1, maxLength: 5 }),
    });
    fc.assert(
      fc.property(arb, ({ n, step, wobble }) => {
        const t = northTrack(n, step, 120, wobble); // 0.07 to 0.5 m/s
        const len = lengthOf(t);
        fc.pre(Math.abs(len - MIN_WALK_DISTANCE_M) > 10);
        const c = parse([t])[0];
        expect(speedOf(t)).toBeLessThanOrEqual(WALKING_SPEED_LIMIT_MPS);
        expect(c.status === 'too-short').toBe(len < MIN_WALK_DISTANCE_M);
        if (len >= MIN_WALK_DISTANCE_M) expect(c.status).toBe('ready');
      }),
      RUNS,
    );
  });

  // Feature: gpx-import, Property 3: No ready candidate violates the walk thresholds
  it('P3: ready candidates are slow enough, long enough and in time order', () => {
    fc.assert(
      fc.property(fc.array(trackArb, { minLength: 1, maxLength: 4 }), (tracks) => {
        for (const c of parse(tracks)) {
          if (c.status !== 'ready') continue;
          expect(c.averageSpeedMps).toBeLessThanOrEqual(WALKING_SPEED_LIMIT_MPS);
          expect(c.distance).toBeGreaterThanOrEqual(MIN_WALK_DISTANCE_M);
          for (let i = 1; i < c.points.length; i++) expect(c.points[i][2]).toBeGreaterThan(c.points[i - 1][2]);
        }
      }),
      RUNS,
    );
  });

  // Feature: gpx-import, Property 7: Stored distance matches stored points
  it('P7: distance equals the path length of the points', () => {
    fc.assert(
      fc.property(fc.array(trackArb, { minLength: 1, maxLength: 4 }), (tracks) => {
        for (const c of parse(tracks)) {
          if (c.status === 'ready') expect(Math.abs(c.distance - pathLength(c.points))).toBeLessThan(1);
        }
      }),
      RUNS,
    );
  });
});

// Slow, long tracks, so most of them are ready.
const walkTrackArb = fc.record({
  n: fc.integer({ min: 3, max: 20 }),
  step: fc.integer({ min: 30, max: 120 }),
  start: fc.integer({ min: 0, max: 5 * 86_400 }),
  name: fc.option(fc.constantFrom('Morning loop', '   ', '', 'Canal'), { nil: undefined }),
}).map(({ n, step, start, name }): TrackSpec => {
  const t = northTrack(n, step, 100, [0]);
  return { name, points: t.points.map((p) => [p[0], p[1], p[2] + start * 1000] as Pt) };
});

describe('gpx walk conversion properties', () => {
  // Feature: gpx-import, Property 8: Imported walk fields are internally consistent
  it('P8: converted walks have consistent fields and unique ids', () => {
    fc.assert(
      fc.property(
        fc.array(walkTrackArb, { minLength: 1, maxLength: 4 }),
        fc.double({ min: 0.4, max: 1.2, noNaN: true }),
        (tracks, strideM) => {
          const settings = { ...DEFAULT_SETTINGS, strideM };
          const cands = parse(tracks);
          const ready = cands.filter((c) => c.status === 'ready');
          // Existing ids collide with the ones we are about to make.
          const existing = new Set(ready.map((c) => `g-${c.start.toString(36)}`));
          const walks = candidatesToWalks(cands, existing, settings);
          expect(walks).toHaveLength(ready.length);
          const ids = new Set(existing);
          walks.forEach((w, i) => {
            const c = ready[i];
            expect(w.id.startsWith('g-')).toBe(true);
            expect(ids.has(w.id)).toBe(false);
            ids.add(w.id);
            expect(w.steps).toBe(stepsFromDistance(c.distance, settings));
            expect(w.stepSource).toBe('estimate');
            expect(w.start).toBe(c.points[0][2]);
            expect(w.end).toBe(c.points[c.points.length - 1][2]);
            const given = tracks[c.sourceTrackIndex].name?.trim();
            expect(w.name).toBe(given ? given : walkTitle(w.start));
          });
        },
      ),
      RUNS,
    );
  });
});

describe('gpx duplicate properties', () => {
  const existingArb = fc.array(
    fc.record({
      start: fc.integer({ min: 0, max: 6 * 86_400 }),
      len: fc.integer({ min: 0, max: 3600 }),
      manual: fc.boolean(),
    }),
    { maxLength: 3 },
  ).map((xs) => xs.map(({ start, len, manual }, i): Walk => {
    const s = T0 + start * 1000;
    const e = s + len * 1000;
    return manual
      ? { id: `m${i}`, start: s, end: s, points: [], distance: 400, steps: 540, stepSource: 'manual' }
      : { id: `e${i}`, start: s, end: e, points: [[-3.2, 55.95, s], [-3.2, 55.96, e]], distance: 1100, steps: 1500, stepSource: 'motion' };
  }));

  // Feature: gpx-import, Property 9: No two ready candidates (or a ready candidate and an existing GPS walk) overlap
  it('P9: surviving candidates never overlap each other or an existing GPS walk', () => {
    fc.assert(
      fc.property(
        fc.array(walkTrackArb, { minLength: 1, maxLength: 4 }),
        fc.array(walkTrackArb, { maxLength: 3 }),
        existingArb,
        (a, b, existing) => {
          const all = dedupeAcrossFiles([...parse(a, existing, '0:'), ...parse(b, existing, '1:')]);
          const ready = all.filter((c) => c.status === 'ready');
          for (let i = 0; i < ready.length; i++) {
            for (let j = i + 1; j < ready.length; j++) expect(overlaps(ready[i], ready[j])).toBe(false);
            for (const w of existing) if (w.points.length) expect(overlaps(ready[i], w)).toBe(false);
          }
          // A manual walk never causes a skip.
          const manualOnly = existing.filter((w) => !w.points.length);
          expect(parse(a, manualOnly).map((c) => c.status)).toEqual(parse(a).map((c) => c.status));
        },
      ),
      RUNS,
    );
  });

  // Feature: gpx-import, Property 10: Re-importing the same file yields all duplicates
  it('P10: a second import of the same file has no ready candidates', () => {
    fc.assert(
      fc.property(fc.array(walkTrackArb, { minLength: 1, maxLength: 4 }), (tracks) => {
        const first = parse(tracks);
        const walks = candidatesToWalks(first, new Set(), DEFAULT_SETTINGS);
        const second = parse(tracks, walks);
        first.forEach((c, i) => {
          if (c.status === 'ready') expect(second[i].status).toBe('duplicate');
          else expect(second[i].status).toBe(c.status);
        });
      }),
      RUNS,
    );
  });
});

describe('gpx writer properties', () => {
  const safeChar = fc.constantFrom(...'abcXYZ019 .,-_&<>\'"éß日本語/:;()#!?'.split(''));
  const nameArb = fc.string({ unit: safeChar, minLength: 1, maxLength: 24 }).filter((n) => n.trim().length > 0);
  const walkArb = fc.tuple(ptsArb(2, 20), nameArb).map(([points, name]): Walk => ({
    id: 'x', name, start: points[0][2], end: points[points.length - 1][2], points,
    distance: pathLength(points), steps: 1, stepSource: 'estimate',
  }));

  // Feature: gpx-import, Property 11: GPX writer/parser round trip
  it('P11: formatGpx then readTracks returns the same points and names', () => {
    fc.assert(
      fc.property(fc.array(walkArb, { minLength: 1, maxLength: 3 }), (walks) => {
        const read = readTracks(formatGpx(walks));
        if (!('tracks' in read)) throw new Error(read.error);
        expect(read.tracks).toHaveLength(walks.length);
        walks.forEach((w, i) => {
          const t = read.tracks[i];
          expect(t.points).toHaveLength(w.points.length);
          t.points.forEach((p, k) => {
            expect(Math.abs(p[0] - w.points[k][0])).toBeLessThan(1e-6);
            expect(Math.abs(p[1] - w.points[k][1])).toBeLessThan(1e-6);
            expect(p[2]).toBe(w.points[k][2]);
          });
          expect(t.name).toBe((w.name ?? '').trim());
        });
      }),
      RUNS,
    );
  });

  // Feature: gpx-import, Property 12: Name escaping is safe and reversible
  it('P12: names with & < > survive a round trip', () => {
    const special = fc.string({ unit: fc.constantFrom('&', '<', '>', 'a', ' ', ';', 'amp', '&amp;', '<b>'), minLength: 1, maxLength: 12 });
    fc.assert(
      fc.property(special, (name) => {
        fc.pre(name.trim().length > 0);
        const w: Walk = { id: 'x', name, start: T0, end: T0 + 1000, points: [[-3.2, 55.95, T0], [-3.2, 55.96, T0 + 1000]], distance: 1, steps: 1, stepSource: 'estimate' };
        const xml = formatGpx([w]);
        const inner = /<name>([\s\S]*?)<\/name>/.exec(xml)?.[1] ?? '';
        expect(inner).not.toMatch(/[<>]/);
        expect(inner.replace(/&(amp|lt|gt);/g, '')).not.toContain('&');
        const read = readTracks(xml);
        if (!('tracks' in read)) throw new Error(read.error);
        expect(read.tracks[0].name).toBe(name.trim());
      }),
      RUNS,
    );
  });
});

describe('gpx import and the follower', () => {
  // Feature: gpx-import, Requirement 15.6: importing never shrinks the trail or lets It pass you
  it('importing walks never decreases the trail and It never passes you', () => {
    const manualArb = fc.array(
      fc.record({ gap: fc.integer({ min: 1, max: 3 * 86_400 }), distance: fc.integer({ min: 20, max: 8000 }) }),
      { maxLength: 4 },
    );
    fc.assert(
      fc.property(manualArb, fc.array(walkTrackArb, { minLength: 1, maxLength: 4 }), fc.integer({ min: 0, max: 10 * 86_400 }), (specs, tracks, after) => {
        let cursor = T0 - 40 * 86_400_000;
        const existing: Walk[] = specs.map((s, i) => {
          cursor += s.gap * 1000;
          return { id: `m${i}`, start: cursor, end: cursor, points: [], distance: s.distance, steps: 1, stepSource: 'manual' };
        });
        const added = candidatesToWalks(parse(tracks, existing), new Set(existing.map((w) => w.id)), DEFAULT_SETTINGS);
        const before = buildTrail(existing);
        const trail = buildTrail([...existing, ...added]);
        expect(trail.total).toBeGreaterThanOrEqual(before.total);
        const now = Math.max(cursor, ...added.map((w) => w.end), T0) + after * 1000;
        const st = simulate(trail, [], DEFAULT_SETTINGS.paceMPerDay, now);
        expect(st.itDist).toBeLessThanOrEqual(st.youDist + 1e-6);
        expect(st.itDist).toBeLessThanOrEqual(trail.total + 1e-6);
        expect(st.lead).toBeGreaterThanOrEqual(0);
      }),
      RUNS,
    );
  });
});
