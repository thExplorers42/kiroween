import { pathLength } from './geo';
import { stepsFromDistance, walkTitle } from './stats';
import type { Pt, Settings, Walk } from './types';

/**
 * GPX import: turns GPX text into candidate walks. Pure apart from DOMParser,
 * which only reads the text it is given. No network, no storage.
 */

export type CandidateStatus =
  | 'ready' | 'too-fast' | 'too-short' | 'duplicate' | 'no-time' | 'invalid' | 'future';

export interface Candidate {
  /** Unique within one import. Used for checkbox state. */
  key: string;
  status: CandidateStatus;
  /** Copy to show when status is not 'ready'. */
  reason: string | null;
  name: string;
  /** First and last timestamps, or 0 when the track has no usable times. */
  start: number;
  end: number;
  /** Simplified points. Empty unless status is 'ready'. */
  points: Pt[];
  /** Haversine length of `points`. 0 unless status is 'ready'. */
  distance: number;
  /** From the original points, before simplification. */
  averageSpeedMps: number;
  sourceFileName: string;
  sourceTrackIndex: number;
}

export interface ParsedFile {
  fileName: string;
  candidates?: Candidate[];
  error?: string;
}

export interface ParseGpxOptions {
  /** Shared clock time. Tracks ending after it are 'future'. */
  now: number;
  /** Existing walks. Walks with no points (manual) are ignored. */
  existingWalks: Walk[];
  settings: Settings;
  /** Prepended to candidate keys so two files with the same name stay distinct. */
  keyPrefix?: string;
}

export const WALKING_SPEED_LIMIT_MPS = 2.5;
export const MIN_WALK_DISTANCE_M = 100;
export const SIMPLIFY_TOLERANCE_M = 5;
export const MAX_POINTS = 1500;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const GPX_MESSAGES = {
  invalidFile: 'This file is not a valid GPX file.',
  noTracks: 'No tracks found. This file has routes or waypoints only.',
  noTime: 'This track has no timestamps. It Follows needs times to place the walk.',
  fewPoints: 'This track has too few points.',
  noDuration: 'This track has no duration.',
  future: 'This walk ends in the future.',
  tooShort: 'Skipped: shorter than 100 m.',
  duplicate: 'Skipped: you already have a walk at this time.',
  tooFast: (kmh: number) => `Skipped: this looks like a run or a ride (average ${kmh.toFixed(1)} km/h).`,
} as const;

// ---------------------------------------------------------------------------
// Simplification

const R = 6371008.8;
const RAD = Math.PI / 180;

/** Distance in metres from p to the segment a-b, in a flat frame centred on a. */
function perpendicularDistanceM(p: Pt, a: Pt, b: Pt): number {
  const k = Math.cos(a[1] * RAD) * R * RAD;
  const m = R * RAD;
  const px = (p[0] - a[0]) * k;
  const py = (p[1] - a[1]) * m;
  const bx = (b[0] - a[0]) * k;
  const by = (b[1] - a[1]) * m;
  const len2 = bx * bx + by * by;
  if (len2 === 0) return Math.hypot(px, py);
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / len2));
  return Math.hypot(px - t * bx, py - t * by);
}

function douglasPeucker(points: Pt[], tol: number): Pt[] {
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop() as [number, number];
    if (hi - lo < 2) continue;
    let maxDist = -1;
    let maxIdx = -1;
    for (let i = lo + 1; i < hi; i++) {
      const d = perpendicularDistanceM(points[i], points[lo], points[hi]);
      if (d > maxDist) { maxDist = d; maxIdx = i; }
    }
    if (maxDist > tol) {
      keep[maxIdx] = 1;
      stack.push([lo, maxIdx], [maxIdx, hi]);
    }
  }
  const out: Pt[] = [];
  for (let i = 0; i < points.length; i++) if (keep[i]) out.push(points[i]);
  return out;
}

/**
 * Douglas-Peucker. Keeps the first and last point and returns an in-order
 * subsequence of the input. Grows the tolerance by 1.5 until at most
 * `maxPoints` remain.
 */
export function simplify(points: Pt[], toleranceM: number, maxPoints: number): Pt[] {
  if (points.length <= 2) return points.slice();
  let tol = Math.max(toleranceM, 1e-6);
  let result = douglasPeucker(points, tol);
  for (let i = 0; result.length > maxPoints && i < 30; i++) {
    tol *= 1.5;
    result = douglasPeucker(points, tol);
  }
  // Guarantee the cap even if the tolerance loop ran out.
  if (result.length > maxPoints) return [points[0], points[points.length - 1]];
  return result;
}

// ---------------------------------------------------------------------------
// Reading tracks

/** [lon, lat, timestamp or null when the trackpoint has no usable time] */
export type RawPoint = [number, number, number | null];

export interface RawTrack {
  name: string | null;
  points: RawPoint[];
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)?$/i;

/** ISO 8601 to ms. A value with no zone designator is read as UTC. */
export function parseGpxTime(s: string): number | null {
  const v = s.trim();
  if (!ISO.test(v)) return null;
  const zoned = /(Z|[+-]\d{2}(:?\d{2})?)$/i.test(v) ? v : `${v}Z`;
  const t = Date.parse(zoned);
  return Number.isFinite(t) ? t : null;
}

function kids(el: Element, name: string): Element[] {
  return Array.from(el.children).filter((c) => c.localName === name);
}

/**
 * Reads every `trk` in the document. Ignores `rte` and `wpt`. Drops
 * trackpoints with unusable coordinates. Keeps the points in document order.
 */
export function readTracks(text: string): { tracks: RawTrack[] } | { error: string } {
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(text.replace(/^\uFEFF/, ''), 'application/xml');
  } catch {
    return { error: GPX_MESSAGES.invalidFile };
  }
  const root = doc.documentElement;
  if (!root || root.localName === 'parsererror' || doc.getElementsByTagName('parsererror').length > 0) {
    return { error: GPX_MESSAGES.invalidFile };
  }
  if (root.localName !== 'gpx') return { error: GPX_MESSAGES.invalidFile };
  const trks = kids(root, 'trk');
  if (!trks.length) return { error: GPX_MESSAGES.noTracks };
  const tracks = trks.map((trk) => {
    const nameEl = kids(trk, 'name')[0];
    const name = nameEl?.textContent?.trim() || null;
    const points: RawPoint[] = [];
    for (const seg of kids(trk, 'trkseg')) {
      for (const pt of kids(seg, 'trkpt')) {
        const latS = pt.getAttribute('lat');
        const lonS = pt.getAttribute('lon');
        const lat = latS === null || latS.trim() === '' ? NaN : Number(latS);
        const lon = lonS === null || lonS.trim() === '' ? NaN : Number(lonS);
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) continue;
        const timeEl = kids(pt, 'time')[0];
        points.push([lon, lat, timeEl ? parseGpxTime(timeEl.textContent ?? '') : null]);
      }
    }
    return { name, points };
  });
  return { tracks };
}

// ---------------------------------------------------------------------------
// Classification

function emptyCandidate(raw: RawTrack, fileName: string, index: number, keyPrefix: string): Candidate {
  const times = raw.points.map((p) => p[2]).filter((t): t is number => t !== null);
  return {
    key: `${keyPrefix}${fileName}#${index}`,
    status: 'ready',
    reason: null,
    name: raw.name ?? '',
    start: times.length ? Math.min(...times) : 0,
    end: times.length ? Math.max(...times) : 0,
    points: [],
    distance: 0,
    averageSpeedMps: 0,
    sourceFileName: fileName,
    sourceTrackIndex: index,
  };
}

function skip(c: Candidate, status: CandidateStatus, reason: string): Candidate {
  return { ...c, status, reason, points: [], distance: 0 };
}

/** Simplifies a ready track. Falls back to a finer tolerance if the path would drop under the minimum distance. */
function simplifyKeepingLength(pts: Pt[]): Pt[] {
  let tol = SIMPLIFY_TOLERANCE_M;
  let out = simplify(pts, tol, MAX_POINTS);
  for (let i = 0; i < 6 && pathLength(out) < MIN_WALK_DISTANCE_M; i++) {
    tol /= 2;
    out = simplify(pts, tol, MAX_POINTS);
  }
  return out;
}

function classify(raw: RawTrack, fileName: string, index: number, opts: ParseGpxOptions): Candidate {
  const base = emptyCandidate(raw, fileName, index, opts.keyPrefix ?? '');
  const named = (c: Candidate, start: number): Candidate => ({ ...c, name: c.name || walkTitle(start) });

  if (raw.points.length < 2) return named(skip(base, 'invalid', GPX_MESSAGES.fewPoints), base.start);
  if (raw.points.some((p) => p[2] === null)) return named(skip(base, 'no-time', GPX_MESSAGES.noTime), base.start);

  const sorted = (raw.points as Pt[]).slice().sort((a, b) => a[2] - b[2]);
  const start = sorted[0][2];
  const end = sorted[sorted.length - 1][2];
  const timed = named({ ...base, start, end }, start);
  if (end === start) return skip(timed, 'invalid', GPX_MESSAGES.noDuration);
  const pts: Pt[] = [];
  for (const p of sorted) if (!pts.length || p[2] !== pts[pts.length - 1][2]) pts.push(p);

  if (end > opts.now) return skip(timed, 'future', GPX_MESSAGES.future);

  const length = pathLength(pts);
  const speed = length / ((end - start) / 1000);
  const withSpeed = { ...timed, averageSpeedMps: speed };
  if (speed > WALKING_SPEED_LIMIT_MPS) {
    return skip(withSpeed, 'too-fast', GPX_MESSAGES.tooFast(speed * 3.6));
  }
  if (length < MIN_WALK_DISTANCE_M) return skip(withSpeed, 'too-short', GPX_MESSAGES.tooShort);

  const simple = simplifyKeepingLength(pts);
  const distance = pathLength(simple);
  if (distance < MIN_WALK_DISTANCE_M) return skip(withSpeed, 'too-short', GPX_MESSAGES.tooShort);
  return { ...withSpeed, points: simple, distance };
}

// ---------------------------------------------------------------------------
// Duplicates

const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart <= bEnd && bStart <= aEnd;

/**
 * Marks ready candidates that overlap an existing GPS walk, or an earlier
 * ready candidate, as duplicates. The earlier start wins; list order breaks ties.
 */
function markDuplicates(candidates: Candidate[], existing: Walk[]): Candidate[] {
  const gps = existing.filter((w) => w.points.length > 0);
  const order = candidates
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c.status === 'ready')
    .sort((a, b) => a.c.start - b.c.start || a.i - b.i);
  const out = candidates.slice();
  let keptEnd = -Infinity;
  for (const { c, i } of order) {
    const dup = gps.some((w) => overlaps(c.start, c.end, w.start, w.end)) || c.start <= keptEnd;
    if (dup) out[i] = skip(c, 'duplicate', GPX_MESSAGES.duplicate);
    else keptEnd = Math.max(keptEnd, c.end);
  }
  return out;
}

/** Duplicate detection across the candidates of several files. Returns a new array. */
export function dedupeAcrossFiles(candidates: Candidate[]): Candidate[] {
  return markDuplicates(candidates, []);
}

// ---------------------------------------------------------------------------
// Public parse

export function parseGpxFile(text: string, fileName: string, opts: ParseGpxOptions): ParsedFile {
  const read = readTracks(text);
  if ('error' in read) return { fileName, error: read.error };
  const classified = read.tracks.map((t, i) => classify(t, fileName, i, opts));
  return { fileName, candidates: markDuplicates(classified, opts.existingWalks) };
}

// ---------------------------------------------------------------------------
// To walks

/** Turns ready candidates into Walk objects with unique `g-` ids. Other candidates are ignored. */
export function candidatesToWalks(candidates: Candidate[], existingIds: Set<string>, settings: Settings): Walk[] {
  const used = new Set(existingIds);
  const out: Walk[] = [];
  for (const c of candidates) {
    if (c.status !== 'ready' || c.points.length < 2) continue;
    const start = c.points[0][2];
    const end = c.points[c.points.length - 1][2];
    const stem = `g-${start.toString(36)}`;
    let id = stem;
    for (let n = 2; used.has(id); n++) id = `${stem}-${n}`;
    used.add(id);
    out.push({
      id,
      name: c.name,
      start,
      end,
      points: c.points,
      distance: c.distance,
      steps: stepsFromDistance(c.distance, settings),
      stepSource: 'estimate',
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Writer

const escapeXml = (s: string) =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000B\u000C\u000D\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** GPX 1.1 with one `trk` and one `trkseg` per walk. */
export function formatGpx(walks: Walk[]): string {
  const trks = walks.map((w) => {
    const name = w.name !== undefined ? `\n    <name>${escapeXml(w.name)}</name>` : '';
    const pts = w.points
      .map((p) => `      <trkpt lat="${p[1].toFixed(7)}" lon="${p[0].toFixed(7)}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`)
      .join('\n');
    return `  <trk>${name}\n    <trkseg>\n${pts}\n    </trkseg>\n  </trk>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="It Follows" xmlns="http://www.topografix.com/GPX/1/1">\n${trks.join('\n')}\n</gpx>\n`;
}
