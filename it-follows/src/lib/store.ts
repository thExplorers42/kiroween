import type { AppData, Mode, Pt, Walk } from './types';
import { DEFAULT_SETTINGS } from './types';

const key = (m: Mode) => `itfollows:v1:${m}`;
const MODE_KEY = 'itfollows:v1:mode';

export function emptyData(mode: Mode): AppData {
  return {
    version: 1, mode, walks: [], stalls: [], settings: { ...DEFAULT_SETTINGS },
    clockOffset: 0, lastGlimpseAt: 0, lastTapeAt: 0, onboarded: false, createdAt: Date.now(),
  };
}

export function load(mode: Mode): AppData | null {
  try {
    const raw = localStorage.getItem(key(mode));
    if (!raw) return null;
    const d = JSON.parse(raw) as AppData;
    if (d.version !== 1) return null;
    d.walks = d.walks.map(unpackWalk);
    d.settings = { ...DEFAULT_SETTINGS, ...d.settings };
    d.lastTapeAt ??= 0;
    d.onboarded ??= true;
    return d;
  } catch {
    return null;
  }
}

/** Saves to this browser. Returns false if the browser refused (storage full or blocked). */
export function save(d: AppData): boolean {
  try {
    localStorage.setItem(key(d.mode), JSON.stringify({ ...d, walks: d.walks.map(packWalk) }));
    return true;
  } catch {
    return false;
  }
}

/*
 * Routes are stored delta-encoded: [lon*1e5, lat*1e5, t/1000] for the first
 * point, then differences. About 10 characters a point instead of 40, so a
 * daily walker fits years of routes in the browser's 5 MB.
 */
type Packed = Omit<Walk, 'points'> & { points?: Pt[]; p?: number[] };

export function packWalk(w: Walk): Packed {
  if (!w.points.length) return w;
  const out: number[] = [];
  let px = 0, py = 0, pt = 0;
  for (const [lon, lat, t] of w.points) {
    const x = Math.round(lon * 1e5), y = Math.round(lat * 1e5), s = Math.round(t / 1000);
    out.push(x - px, y - py, s - pt);
    px = x; py = y; pt = s;
  }
  const { points: _points, ...rest } = w; // eslint-disable-line @typescript-eslint/no-unused-vars
  void _points;
  return { ...rest, p: out };
}

export function unpackWalk(w: Packed): Walk {
  if (w.points) return w as Walk;
  const pts: Pt[] = [];
  const p = w.p ?? [];
  let x = 0, y = 0, s = 0;
  for (let i = 0; i + 2 < p.length; i += 3) {
    x += p[i]; y += p[i + 1]; s += p[i + 2];
    pts.push([x / 1e5, y / 1e5, s * 1000]);
  }
  const { p: _p, ...rest } = w;
  void _p;
  return { ...rest, points: pts } as Walk;
}

export function loadMode(): Mode | null {
  try {
    const m = localStorage.getItem(MODE_KEY);
    return m === 'demo' || m === 'real' ? m : null;
  } catch {
    return null;
  }
}

export function saveMode(m: Mode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    /* ignore */
  }
}

export function wipe(mode: Mode) {
  try {
    localStorage.removeItem(key(mode));
  } catch {
    /* ignore */
  }
}
