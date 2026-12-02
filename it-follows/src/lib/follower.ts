import { haversine } from './geo';
import { REST_DAY_MS } from './stats';
import type { Origin, Stall, Walk } from './types';

/**
 * The follower walks your recorded routes, in the order you walked them,
 * at a constant pace. It never walks faster, it never skips ahead of you,
 * and it does not need roads between one walk and the next.
 *
 * Everything here is derived from timestamps, so the position is correct
 * even after the app has been closed for days.
 */

export interface Trail {
  /** Walks in chronological order. */
  walks: Walk[];
  /** Cumulative path distance at the end of each walk. */
  cumEnd: number[];
  /** Per walk, cumulative distance at each point (offset included). */
  cumPts: number[][];
  total: number;
}

export function buildTrail(walksIn: Walk[]): Trail {
  const walks = [...walksIn].sort((a, b) => a.start - b.start);
  const cumEnd: number[] = [];
  const cumPts: number[][] = [];
  let off = 0;
  for (const w of walks) {
    const c: number[] = [];
    if (w.points.length) {
      c.push(off);
      let d = off;
      for (let i = 1; i < w.points.length; i++) {
        d += haversine(w.points[i - 1], w.points[i]);
        c.push(d);
      }
      // Trust the stored distance (it may have been filtered differently); scale to match.
      const raw = d - off;
      if (raw > 0 && Math.abs(raw - w.distance) > 1) {
        const k = w.distance / raw;
        for (let i = 0; i < c.length; i++) c[i] = off + (c[i] - off) * k;
      }
    }
    off += w.distance;
    cumPts.push(c);
    cumEnd.push(off);
  }
  return { walks, cumEnd, cumPts, total: off };
}

/** Distance you had walked by time t. Walks in progress count point by point. */
export function userDistanceAt(trail: Trail, t: number): number {
  let d = 0;
  for (let i = 0; i < trail.walks.length; i++) {
    const w = trail.walks[i];
    if (w.end <= t) {
      d = trail.cumEnd[i];
      continue;
    }
    if (w.start > t) break;
    const pts = w.points;
    const c = trail.cumPts[i];
    let j = 0;
    while (j + 1 < pts.length && pts[j + 1][2] <= t) j++;
    d = pts.length ? c[j] : d;
    break;
  }
  return d;
}

export interface FollowerState {
  /** Metres along your trail It has covered. */
  itDist: number;
  /** Metres you have walked in total. */
  youDist: number;
  /** youDist - itDist. */
  lead: number;
  caught: boolean;
  /** When It last reached you (if caught now). */
  caughtSince: number | null;
  /** How many times It has caught up, ever. */
  catches: number;
  /** ms until It reaches your last step, if you stop walking now. */
  eta: number;
  /** Currently standing still because you shook it off. */
  stalledUntil: number | null;
  /** Why It is standing still, if it is. */
  stallReason?: Stall['reason'];
  speed: number;
}

export const msPerDay = 86_400_000;

/**
 * Simulate the follower from the end of your first walk to `now`.
 * Between events It moves at `paceMPerDay`; it is clamped to your walked
 * distance; during a stall it stands still.
 */
export function simulate(
  trail: Trail,
  stalls: Stall[],
  paceMPerDay: number,
  now: number,
  origin?: Origin,
): FollowerState {
  const v = paceMPerDay / msPerDay; // metres per ms
  const youDist = userDistanceAt(trail, now);
  const first = trail.walks[0];
  if (origin && first && now < origin.at) {
    // Before It began: stand at the origin (clamped to what existed), never caught.
    const itDist = Math.min(Math.max(0, origin.dist), completedDistance(trail, now));
    const lead = Math.max(0, youDist - itDist);
    return {
      itDist, youDist, lead, caught: false, caughtSince: null,
      catches: origin.catches ?? 0, eta: v > 0 ? lead / v : Infinity, stalledUntil: null, speed: v,
    };
  }
  if (!first || (!origin && first.end > now)) {
    return {
      itDist: 0, youDist, lead: youDist, caught: false, caughtSince: null,
      catches: 0, eta: v > 0 ? youDist / v : Infinity, stalledUntil: null, speed: v,
    };
  }
  const L0 = origin ? completedDistance(trail, origin.at) : trail.cumEnd[0];
  const t0 = origin ? origin.at : first.end;

  // Event times: walk ends (your trail grows), stall bounds, now.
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

  let f = origin ? Math.min(Math.max(0, origin.dist), L0) : 0;
  let t = t0;
  let L = L0;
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
    // Completed walks up to and including time e extend the trail.
    const Lnew = completedDistance(trail, e);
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
  // While a walk is in progress, the live distance counts as lead too.
  const lead = Math.max(0, youDist - f);
  const eta = caught ? 0 : (v > 0 ? lead / v : Infinity) + (stalledUntil ? stalledUntil - now : 0);
  return { itDist: f, youDist, lead, caught, caughtSince, catches: catches + (origin?.catches ?? 0), eta, stalledUntil, stallReason: stall?.reason, speed: v };
}

export function completedDistance(trail: Trail, t: number): number {
  let d = 0;
  for (let i = 0; i < trail.walks.length; i++) {
    if (trail.walks[i].end <= t) d = trail.cumEnd[i];
    else break;
  }
  return d;
}

export interface TrailPoint {
  lonLat: [number, number];
  walkIndex: number;
  /** True if this stretch was logged without GPS: It is somewhere off the map. */
  offMap: boolean;
}

/** Where on the map a distance along the trail lies. */
export function pointAt(trail: Trail, dist: number): TrailPoint | null {
  const { walks, cumEnd, cumPts } = trail;
  if (!walks.length) return null;
  let wi = cumEnd.findIndex((c) => dist <= c);
  if (wi < 0) wi = walks.length - 1;
  const w = walks[wi];
  if (!w.points.length) {
    // Walk had no GPS. Stand at the last known point before it.
    for (let k = wi - 1; k >= 0; k--) {
      const p = walks[k].points;
      if (p.length) return { lonLat: [p[p.length - 1][0], p[p.length - 1][1]], walkIndex: wi, offMap: true };
    }
    for (let k = wi + 1; k < walks.length; k++) {
      const p = walks[k].points;
      if (p.length) return { lonLat: [p[0][0], p[0][1]], walkIndex: wi, offMap: true };
    }
    return null;
  }
  const c = cumPts[wi];
  // Binary search for segment.
  let lo = 0;
  let hi = c.length - 1;
  if (dist <= c[0]) return { lonLat: [w.points[0][0], w.points[0][1]], walkIndex: wi, offMap: false };
  if (dist >= c[hi]) return { lonLat: [w.points[hi][0], w.points[hi][1]], walkIndex: wi, offMap: false };
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (c[mid] <= dist) lo = mid;
    else hi = mid;
  }
  const seg = c[hi] - c[lo];
  const k = seg > 0 ? (dist - c[lo]) / seg : 0;
  const a = w.points[lo];
  const b = w.points[hi];
  return { lonLat: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], walkIndex: wi, offMap: false };
}

/** Coordinates of the trail between two distances, for drawing Its covered path. */
export function sliceTrail(trail: Trail, from: number, to: number): [number, number][][] {
  const out: [number, number][][] = [];
  trail.walks.forEach((w, wi) => {
    if (!w.points.length) return;
    const c = trail.cumPts[wi];
    if (c[c.length - 1] < from || c[0] > to) return;
    const line: [number, number][] = [];
    const s = pointAt(trail, Math.max(from, c[0]));
    if (s && s.walkIndex === wi) line.push(s.lonLat);
    for (let i = 0; i < w.points.length; i++) {
      if (c[i] > from && c[i] < to) line.push([w.points[i][0], w.points[i][1]]);
    }
    const e = pointAt(trail, Math.min(to, c[c.length - 1]));
    if (e && e.walkIndex === wi) line.push(e.lonLat);
    if (line.length > 1) out.push(line);
  });
  return out;
}

/**
 * Where It starts after history is imported. Importing must neither help nor
 * hurt the chase: the lead after is the lead before, or one hour of Its pace
 * if that is more (so a caught user is never caught at the moment of import),
 * capped at the whole completed trail. Catches before the import are kept in
 * `catches`, and `simulate` adds them to the ones counted afterwards.
 */
export function originAfterImport(args: {
  walksBefore: Walk[];
  imported: Walk[];
  stalls: Stall[];
  pace: number;
  now: number;
  originBefore?: Origin;
}): Origin {
  const { walksBefore, imported, stalls, pace, now, originBefore } = args;
  const before = walksBefore.length
    ? simulate(buildTrail(walksBefore), stalls, pace, now, originBefore)
    : null;
  const leadBefore = before ? before.lead : 0;
  const catches = before ? before.catches : (originBefore?.catches ?? 0);
  const total = completedDistance(buildTrail([...walksBefore, ...imported]), now);
  const oneHour = pace / 24;
  const lead = Math.min(total, Math.max(leadBefore, oneHour));
  return { at: now, dist: total - lead, catches };
}

/** Shake-off rule: walking this far in one walk while caught makes It lose your trail. */
export const SHAKE_OFF_M = 1000;
export const SHAKE_OFF_STALL_MS = 12 * 3_600_000;

/**
 * Given a just-finished walk, decide whether it shook It off.
 * It must have been caught when the walk started.
 */
export function shakeOffFor(
  walksBefore: Walk[],
  stalls: Stall[],
  pace: number,
  walk: Walk,
  origin?: Origin,
): Stall | null {
  if (walk.distance < SHAKE_OFF_M) return null;
  const st = simulate(buildTrail(walksBefore), stalls, pace, walk.start, origin);
  if (!st.caught) return null;
  return { at: walk.end, duration: SHAKE_OFF_STALL_MS, reason: 'shook-off' };
}

/**
 * A rest-day stall for a spent token. If another stall covers `spentAt`,
 * the new one starts when it ends, so pauses add up rather than overlap.
 */
export function restStall(stalls: Stall[], spentAt: number): Stall {
  let at = spentAt;
  for (let moved = true; moved; ) {
    moved = false;
    for (const s of stalls) {
      const end = s.at + s.duration;
      if (s.at <= at && at < end) {
        at = end;
        moved = true;
      }
    }
  }
  return { at, duration: REST_DAY_MS, reason: 'rest-day' };
}
