import { describe, expect, it } from 'vitest';
import { buildTrail, originAfterImport, pointAt, restStall, shakeOffFor, simulate, sliceTrail, msPerDay } from '../follower';
import { seedDemo } from '../demo';
import { streak, lastDays } from '../stats';
import type { Stall, Walk } from '../types';

const H = 3_600_000;
const line = (lon0: number, n: number, t0: number, stepM = 100): Walk => {
  // ~100 m per 0.0016 deg lon at lat 55.95
  const pts = Array.from({ length: n + 1 }, (_, i) => [lon0 + i * 0.0016, 55.95, t0 + i * 60_000] as [number, number, number]);
  return { id: `w${t0}`, start: t0, end: t0 + n * 60_000, points: pts, distance: n * stepM, steps: n * 135, stepSource: 'estimate' };
};

describe('follower', () => {
  it('starts at the end of the first walk and moves at constant pace', () => {
    const w = line(-3.2, 20, 0); // 2 km
    const trail = buildTrail([w]);
    const s = simulate(trail, [], 2400, w.end + 12 * H); // 1.2 km in 12 h
    expect(s.itDist).toBeCloseTo(1200, 0);
    expect(s.lead).toBeCloseTo(800, 0);
    expect(s.caught).toBe(false);
    expect(s.eta).toBeCloseTo(8 * H, -3);
  });

  it('catches up on rest days and never passes you', () => {
    const w = line(-3.2, 10, 0);
    const s = simulate(buildTrail([w]), [], 2400, w.end + 3 * msPerDay);
    expect(s.caught).toBe(true);
    expect(s.itDist).toBeCloseTo(1000, 0);
    expect(s.catches).toBe(1);
    expect(s.caughtSince).toBeCloseTo(w.end + 10 * H, -3);
  });

  it('a new walk gives back a lead and the follower resumes', () => {
    const a = line(-3.2, 10, 0);
    const b = line(-3.1, 10, 2 * msPerDay);
    const s = simulate(buildTrail([a, b]), [], 2400, b.end + H);
    expect(s.caught).toBe(false);
    expect(s.itDist).toBeCloseTo(1100, 0);
    expect(s.lead).toBeCloseTo(900, 0);
  });

  it('a long walk while caught shakes it off for 12 h', () => {
    const a = line(-3.2, 10, 0);
    const b = line(-3.1, 15, 2 * msPerDay);
    const stall = shakeOffFor([a], [], 2400, b);
    expect(stall).not.toBeNull();
    const s = simulate(buildTrail([a, b]), [stall!], 2400, b.end + 6 * H);
    expect(s.itDist).toBeCloseTo(1000, 0);
    expect(s.stalledUntil).toBe(b.end + 12 * H);
  });

  it('position is interpolated along the route', () => {
    const w = line(-3.2, 10, 0);
    const p = pointAt(buildTrail([w]), 250)!;
    expect(p.lonLat[0]).toBeCloseTo(-3.2 + 0.004, 5);
    expect(sliceTrail(buildTrail([w]), 0, 250)[0].length).toBeGreaterThan(2);
  });

  it('steps logged without GPS keep It at the last known point', () => {
    const a = line(-3.2, 10, 0);
    const m: Walk = { id: 'm', start: H * 20, end: H * 20, points: [], distance: 500, steps: 700, stepSource: 'manual' };
    const t = buildTrail([a, m]);
    const p = pointAt(t, 1200)!;
    expect(p.offMap).toBe(true);
    expect(p.lonLat[0]).toBeCloseTo(-3.2 + 0.016, 5);
  });
});

describe('demo seed', () => {
  it('opens at dusk with It a few hundred metres behind, on today\'s walk, with a rest day in the week', () => {
    const real = Date.now();
    const d = seedDemo(real);
    const now = real + d.clockOffset;
    expect(new Date(now).getHours()).toBe(19);
    const trail = buildTrail(d.walks);
    const s = simulate(trail, d.stalls, d.settings.paceMPerDay, now, d.origin);
    expect(d.walks.length).toBe(7);
    expect(s.caught).toBe(false);
    expect(s.lead).toBeGreaterThan(500);
    expect(s.lead).toBeLessThan(700);
    // It catches up within a few sample hours if you rest.
    expect(s.eta).toBeLessThan(6 * H);
    const days = lastDays(d.walks, now, 7);
    expect(days.filter((x) => x.steps === 0).length).toBe(1);
    expect(streak(d.walks, now, 1)).toBeGreaterThanOrEqual(2);
  });
});

describe('restStall', () => {
  it('starts at the spend time when nothing covers it', () => {
    expect(restStall([], 5 * H)).toEqual({ at: 5 * H, duration: 24 * H, reason: 'rest-day' });
    // A stall that already ended (half-open) does not cover the moment.
    expect(restStall([{ at: 0, duration: 5 * H, reason: 'shook-off' }], 5 * H).at).toBe(5 * H);
  });

  it('chains after a stall that covers the spend time', () => {
    const s = restStall([{ at: 0, duration: 12 * H, reason: 'shook-off' }], 4 * H);
    expect(s.at).toBe(12 * H);
    expect(s.reason).toBe('rest-day');
  });

  it('chains through stacked stalls', () => {
    const stalls: Stall[] = [
      { at: 0, duration: 12 * H, reason: 'shook-off' },
      { at: 12 * H, duration: 24 * H, reason: 'rest-day' },
    ];
    expect(restStall(stalls, 3 * H).at).toBe(36 * H);
  });

  it('pauses It for the full added time', () => {
    const w = line(-3.2, 20, 0);
    const first = restStall([], w.end);
    const second = restStall([first], w.end + H);
    const stalls = [first, second];
    const t = buildTrail([w]);
    expect(simulate(t, stalls, 2400, w.end + 47 * H).itDist).toBe(0);
    expect(simulate(t, stalls, 2400, w.end + 49 * H).itDist).toBeCloseTo(100, 0);
  });
});

describe('storage and stats regressions (break-ui findings)', () => {
  it('packs and unpacks a route without losing more than a metre or a second', async () => {
    const { packWalk, unpackWalk } = await import('../store');
    const w = line(-3.2, 30, 1_764_000_000_000);
    const back = unpackWalk(JSON.parse(JSON.stringify(packWalk(w))));
    expect(back.points.length).toBe(w.points.length);
    back.points.forEach((p, i) => {
      expect(Math.abs(p[0] - w.points[i][0])).toBeLessThan(1e-5);
      expect(Math.abs(p[1] - w.points[i][1])).toBeLessThan(1e-5);
      expect(Math.abs(p[2] - w.points[i][2])).toBeLessThan(1000);
    });
    expect(JSON.stringify(packWalk(w)).length).toBeLessThan(JSON.stringify(w).length / 2.5);
  });

  it('counts a streak longer than a year', () => {
    const now = new Date(2026, 11, 2, 12).getTime();
    const walks: Walk[] = Array.from({ length: 500 }, (_, i) => {
      const t = new Date(2026, 11, 2 - i, 9).getTime();
      return { id: `s${i}`, start: t, end: t + 1000, points: [], distance: 5000, steps: 7000, stepSource: 'manual' };
    });
    expect(streak(walks, now, 6000)).toBe(500);
  });

  it('calls a 2 am walk today "early this morning"', async () => {
    const { agoPhrase } = await import('../stats');
    const now = new Date(2026, 11, 2, 13).getTime();
    expect(agoPhrase(new Date(2026, 11, 2, 1, 56).getTime(), now)).toBe('early this morning');
  });
});

describe('import catches you (bugfix)', () => {
  // One 1 km walk today, one imported 2 km walk 21 days earlier, pace 3500.
  const now = 100 * msPerDay;
  const today = line(-3.2, 10, now - 2 * H); // 1 km, ends today
  const imported = line(-3.3, 20, now - 21 * msPerDay); // 2 km, 21 days ago
  const pace = 3500;
  const all = [today, imported];

  it('without an origin the import still reproduces the old catch (the bug)', () => {
    expect(simulate(buildTrail(all), [], pace, now).catches).toBeGreaterThanOrEqual(1);
  });

  it('does not catch the user because history was imported, and keeps the lead they had', () => {
    const origin = originAfterImport({ walksBefore: [today], imported: [imported], stalls: [], pace, now });
    const leadBefore = simulate(buildTrail([today]), [], pace, now).lead;
    const s = simulate(buildTrail(all), [], pace, now, origin);
    expect(s.caught).toBe(false);
    expect(s.catches).toBe(0);
    // total 3000, leadBefore ~709 m, one hour 145.8 m: the lead is exactly what they had.
    expect(leadBefore).toBeGreaterThan(pace / 24);
    expect(s.lead).toBeCloseTo(leadBefore, 6);
  });

  it('demo repro: a user with a lead and 2 catches imports an old walk and keeps both', () => {
    const w1 = line(-3.2, 10, 0);
    const w2 = line(-3.2, 10, 5 * msPerDay);
    const w3 = line(-3.2, 40, 12 * msPerDay);
    const t = w3.end + H; // two earlier catches, then a fresh 4 km walk
    const wAll = [w1, w2, w3];
    const state = simulate(buildTrail(wAll), [], pace, t);
    expect(state.catches).toBe(2);
    expect(state.lead).toBeGreaterThan(pace / 24);
    const old = line(-3.4, 41, -30 * msPerDay);
    const origin = originAfterImport({ walksBefore: wAll, imported: [old], stalls: [], pace, now: t });
    const s = simulate(buildTrail([...wAll, old]), [], pace, t, origin);
    expect(s.catches).toBe(2);
    expect(s.lead).toBeCloseTo(state.lead, 6);
    expect(s.caught).toBe(false);
  });

  it('empty app, import only past walks: not caught, lead is one hour of pace', () => {
    const origin = originAfterImport({ walksBefore: [], imported: [imported], stalls: [], pace: 1000, now });
    const s = simulate(buildTrail([imported]), [], 1000, now, origin);
    expect(s.caught).toBe(false);
    expect(s.catches).toBe(0);
    expect(s.lead).toBeCloseTo(1000 / 24, 6);
  });

  it('after the import, rest lets It advance from the origin and catch later, counting only that', () => {
    const origin = originAfterImport({ walksBefore: [today], imported: [imported], stalls: [], pace, now });
    const s1 = simulate(buildTrail(all), [], pace, now + 2 * H, origin);
    expect(s1.itDist).toBeCloseTo(origin.dist + (pace / 24) * 2, 0);
    expect(s1.catches).toBe(0);
    const s2 = simulate(buildTrail(all), [], pace, now + 2 * msPerDay, origin);
    expect(s2.caught).toBe(true);
    expect(s2.catches).toBe(1);
    expect(s2.caughtSince).toBeGreaterThan(origin.at);
  });

  it('a caught user who imports gets one hour of grace, keeps their catch, and is caught again an hour later', () => {
    const w = line(-3.2, 10, 0);
    const t = w.end + 3 * msPerDay;
    const before = simulate(buildTrail([w]), [], pace, t);
    expect(before.caught).toBe(true);
    expect(before.catches).toBe(1);
    const old = line(-3.3, 10, -20 * msPerDay);
    const origin = originAfterImport({ walksBefore: [w], imported: [old], stalls: [], pace, now: t });
    const trail = buildTrail([w, old]);
    const s = simulate(trail, [], pace, t, origin);
    expect(s.caught).toBe(false);
    expect(s.catches).toBe(1);
    expect(s.lead).toBeCloseTo(pace / 24, 6);
    const later = simulate(trail, [], pace, t + 2 * H, origin);
    expect(later.caught).toBe(true);
    expect(later.catches).toBe(2);
  });

  it('an existing caught user who imports recent walks never loses lead', () => {
    const w = line(-3.2, 10, 0);
    const t = w.end + 3 * msPerDay;
    const before = simulate(buildTrail([w]), [], 2400, t);
    expect(before.caught).toBe(true);
    const recent = line(-3.3, 5, t - 3 * H);
    const origin = originAfterImport({ walksBefore: [w], imported: [recent], stalls: [], pace: 2400, now: t });
    const after = simulate(buildTrail([w, recent]), [], 2400, t, origin);
    expect(after.lead).toBeGreaterThanOrEqual(before.lead);
    expect(after.caught).toBe(false);
  });
});

describe('rest days and the streak', () => {
  it('a spent rest day keeps the streak instead of breaking it', () => {
    const now = new Date(2026, 11, 4, 12).getTime();
    const day = (d: number, steps: number): Walk => {
      const t = new Date(2026, 11, d, 9).getTime();
      return { id: `d${d}`, start: t, end: t + 1000, points: [], distance: steps * 0.74, steps, stepSource: 'manual' };
    };
    const walks = [day(1, 7000), day(2, 7000), day(4, 7000)];
    expect(streak(walks, now, 6000)).toBe(1);
    expect(streak(walks, now, 6000, [new Date(2026, 11, 3, 20).getTime()])).toBe(4);
  });
});
