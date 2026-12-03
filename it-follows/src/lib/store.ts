import type { AppData, Mode, Origin, Pt, Walk } from './types';
import { DEFAULT_SETTINGS } from './types';

const key = (m: Mode) => `itfollows:v1:${m}`;
const MODE_KEY = 'itfollows:v1:mode';

export function emptyData(mode: Mode): AppData {
  return {
    version: 1, mode, walks: [], stalls: [], settings: { ...DEFAULT_SETTINGS },
    clockOffset: 0, lastGlimpseAt: 0, lastTapeAt: 0, onboarded: false, createdAt: Date.now(),
  };
}

/**
 * An origin is kept only when `at` and `dist` are finite numbers and `dist >= 0`.
 * `catches` is optional (older origins have none, which counts as 0); when present
 * it must be a finite integer >= 0 or the whole origin is dropped.
 */
export function validOrigin(o: unknown): Origin | undefined {
  if (!o || typeof o !== 'object') return undefined;
  const { at, dist, catches } = o as Partial<Origin>;
  if (typeof at !== 'number' || typeof dist !== 'number') return undefined;
  if (!Number.isFinite(at) || !Number.isFinite(dist) || dist < 0) return undefined;
  if (catches === undefined) return { at, dist };
  if (typeof catches !== 'number' || !Number.isInteger(catches) || catches < 0) return undefined;
  return { at, dist, catches };
}

/** Returns a copy of `d` whose origin is valid or absent. */
export function withValidOrigin(d: AppData): AppData {
  const { origin, ...rest } = d;
  const ok = validOrigin(origin);
  return ok ? { ...rest, origin: ok } : rest;
}

export function load(mode: Mode): AppData | null {
  try {
    const raw = localStorage.getItem(key(mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppData;
    if (parsed.version !== 1) return null;
    const d = withValidOrigin(parsed);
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

/* A walk in progress survives a reload: the recorder writes it here every few seconds. */
const LIVE_KEY = 'itfollows:v1:live';

export interface SavedLive {
  start: number;
  points: Pt[];
  distance: number;
  steps: number;
  stepsOnly: boolean;
  savedAt: number;
}

export function saveLive(l: SavedLive | null) {
  try {
    if (l) localStorage.setItem(LIVE_KEY, JSON.stringify(l));
    else localStorage.removeItem(LIVE_KEY);
  } catch {
    /* ignore */
  }
}

/** A saved walk in progress, if it was written in the last 3 hours. */
export function loadLive(now = Date.now()): SavedLive | null {
  try {
    const raw = localStorage.getItem(LIVE_KEY);
    if (!raw) return null;
    const l = JSON.parse(raw) as SavedLive;
    if (!l || typeof l.start !== 'number' || !Array.isArray(l.points) || now - l.savedAt > 3 * 3_600_000) return null;
    return l;
  } catch {
    return null;
  }
}
