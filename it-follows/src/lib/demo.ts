import routes from '../data/edinburgh-routes.json';
import { haversine } from './geo';
import { buildTrail, shakeOffFor } from './follower';
import { emptyData } from './store';
import type { AppData, Pt, Stall, Walk } from './types';

export interface SeedRoute { id: string; name: string; coords: [number, number][] }
export const ROUTES = routes as SeedRoute[];

/** Deterministic PRNG so the demo looks the same for every judge. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

/** Turn a routed line into a GPS-like trace walked at about 1.35 m/s, with a little jitter. */
export function traceFor(coords: [number, number][], start: number, seed: number, speed = 1.35): { points: Pt[]; distance: number } {
  const r = rng(seed);
  const pts: Pt[] = [];
  let t = start;
  let dist = 0;
  for (let i = 0; i < coords.length; i++) {
    if (i > 0) {
      const d = haversine(coords[i - 1], coords[i]);
      dist += d;
      t += (d / (speed * (0.9 + r() * 0.2))) * 1000;
    }
    const j = 0.000012;
    pts.push([coords[i][0] + (r() - 0.5) * j, coords[i][1] + (r() - 0.5) * j, Math.round(t)]);
  }
  return { points: pts, distance: dist };
}

function walkFrom(route: SeedRoute, start: number, seed: number, stride: number): Walk {
  const { points, distance } = traceFor(route.coords, start, seed);
  const r = rng(seed + 7);
  return {
    id: `demo-${route.id}-${seed}`,
    name: route.name,
    start,
    end: points[points.length - 1][2],
    points,
    distance,
    steps: Math.round((distance / stride) * (0.96 + r() * 0.08)),
    stepSource: 'motion',
  };
}

/** Plan of the seeded week: day offset from today, local hour, route id. Day -3 is a rest day. */
const PLAN: [number, number, string][] = [
  [-6, 7.6, 'oldtown'],
  [-5, 18.2, 'meadows'],
  [-4, 12.4, 'dean'],
  [-4, 20.1, 'canal'],
  [-2, 8.25, 'arthur'],
  [-1, 17.7, 'leith'],
];

/** The route the "simulate a walk" button plays back. */
export const DEMO_LIVE_ROUTE = 'blackford';

export function seedDemo(now = Date.now()): AppData {
  const d = emptyData('demo');
  d.settings.paceMPerDay = 4200;
  // The sample week counts walk steps only, so its goal is set to what those walks reach.
  d.settings.goalSteps = 4000;
  d.settings.glimpses = true;
  const stride = d.settings.strideM;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const walks: Walk[] = [];
  const stalls: Stall[] = [];
  const byId = Object.fromEntries(ROUTES.map((r) => [r.id, r]));
  PLAN.forEach(([day, hour, id], i) => {
    const s = new Date(today);
    s.setDate(s.getDate() + day);
    const start = s.getTime() + hour * 3_600_000;
    const w = walkFrom(byId[id], start, 101 + i * 17, stride);
    const st = shakeOffFor(walks, stalls, d.settings.paceMPerDay, w);
    if (st) stalls.push(st);
    walks.push(w);
  });
  // Today's walk: finished a few hours ago, so "today" always has some steps.
  const w = walkFrom(byId['newtown'], now - 3.2 * 3_600_000, 977, stride);
  const st = shakeOffFor(walks, stalls, d.settings.paceMPerDay, w);
  if (st) stalls.push(st);
  walks.push(w);
  d.walks = walks;
  d.stalls = stalls;
  d.lastGlimpseAt = 0;
  // sanity: keep trail valid
  buildTrail(walks);
  return d;
}
