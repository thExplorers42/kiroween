import routes from '../data/edinburgh-routes.json';
import { haversine } from './geo';
import { buildTrail } from './follower';
import { emptyData } from './store';
import type { AppData, Pt, Walk } from './types';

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

/** Metres It starts behind you in the sample week: close enough for the dusk alert. */
export const SAMPLE_LEAD_M = 640;

/**
 * The sample week. Its clock is set to 19:38 today, after dusk, with It a few
 * hundred metres behind on today's walk, so the alert, the chase and the catch
 * all happen in the first minutes. `clockOffset` carries the sample time.
 */
export function seedDemo(now = Date.now()): AppData {
  const d = emptyData('demo');
  d.settings.paceMPerDay = 4200;
  // The sample week counts walk steps only, so its goal is set to what those walks reach.
  d.settings.goalSteps = 4000;
  d.settings.glimpses = true;
  const stride = d.settings.strideM;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const sampleNow = today.getTime() + (19 * 60 + 38) * 60_000;
  const walks: Walk[] = [];
  const byId = Object.fromEntries(ROUTES.map((r) => [r.id, r]));
  PLAN.forEach(([day, hour, id], i) => {
    const s = new Date(today);
    s.setDate(s.getDate() + day);
    walks.push(walkFrom(byId[id], s.getTime() + hour * 3_600_000, 101 + i * 17, stride));
  });
  // Today's walk: this afternoon, finished well before the sample clock.
  walks.push(walkFrom(byId['newtown'], sampleNow - 2.9 * 3_600_000, 977, stride));
  d.walks = walks;
  d.stalls = [];
  const trail = buildTrail(walks);
  d.origin = { at: sampleNow - 60_000, dist: Math.max(0, trail.total - SAMPLE_LEAD_M), catches: 0 };
  d.clockOffset = sampleNow - now;
  d.lastGlimpseAt = 0;
  return d;
}
