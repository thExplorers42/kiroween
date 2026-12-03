import type { Trail } from './follower';

export type RibbonRow =
  | { kind: 'covered'; count: number; firstStart: number; lastStart: number; metres: number; glyphWalkIndex: number }
  | { kind: 'more'; count: number; metres: number }
  | { kind: 'walk'; walkIndex: number; metres: number; hasIt: boolean; itT: number; isLast: boolean };

const DEFAULT_MAX_WALK_ROWS = 3;

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/**
 * Summarise the Trail as a short list of rows: everything It has covered in
 * one row, the walk It is on, then what is coming, with the middle collapsed
 * when there are more walks than fit.
 */
export function ribbonRows(trail: Trail, itDist: number, opts?: { maxWalkRows?: number }): RibbonRow[] {
  const { walks, cumEnd } = trail;
  const n = walks.length;
  if (n === 0) return [];

  const d = Number.isFinite(itDist) ? Math.max(itDist, 0) : itDist === Infinity ? Infinity : 0;
  const caught = d >= trail.total;
  let itWalk = n - 1;
  if (!caught) {
    for (let i = 0; i < n; i++) {
      if (d < cumEnd[i]) {
        itWalk = i;
        break;
      }
    }
  }

  const itStart = itWalk === 0 ? 0 : cumEnd[itWalk - 1];
  const itDistance = walks[itWalk].distance;
  const itT = caught ? 1 : itDistance > 0 ? clamp01((d - itStart) / itDistance) : 0;

  const walkRow = (i: number): RibbonRow => {
    const hasIt = i === itWalk;
    return {
      kind: 'walk',
      walkIndex: i,
      metres: walks[i].distance,
      hasIt,
      itT: hasIt ? itT : 0,
      isLast: i === n - 1,
    };
  };

  const sumDistance = (from: number, toExclusive: number): number => {
    let s = 0;
    for (let i = from; i < toExclusive; i++) s += walks[i].distance;
    return s;
  };

  const rows: RibbonRow[] = [];
  if (itWalk > 0) {
    rows.push({
      kind: 'covered',
      count: itWalk,
      firstStart: walks[0].start,
      lastStart: walks[itWalk - 1].start,
      metres: sumDistance(0, itWalk),
      glyphWalkIndex: itWalk - 1,
    });
  }

  const requested = opts?.maxWalkRows;
  const base = typeof requested === 'number' && Number.isFinite(requested) ? Math.floor(requested) : DEFAULT_MAX_WALK_ROWS;
  const limit = Math.max(base, 2);
  const tail = n - itWalk;

  if (tail <= limit) {
    for (let i = itWalk; i < n; i++) rows.push(walkRow(i));
  } else {
    const shownEnd = itWalk + (limit - 2); // last index shown before the More_Row
    for (let i = itWalk; i <= shownEnd; i++) rows.push(walkRow(i));
    rows.push({
      kind: 'more',
      count: n - 1 - (shownEnd + 1),
      metres: sumDistance(shownEnd + 1, n - 1),
    });
    rows.push(walkRow(n - 1));
  }
  return rows;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;

/** A whole number per local calendar day, so differences ignore daylight-saving shifts. */
function dayIndex(ms: number): number {
  const d = new Date(ms);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS;
}

export function dayLabel(t: number, now: number): string {
  if (!Number.isFinite(t) || !Number.isFinite(now)) return 'Today';
  const diff = dayIndex(now) - dayIndex(t);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  const dt = new Date(t);
  if (diff <= 6) return WEEKDAYS[dt.getDay()];
  const label = `${dt.getDate()} ${MONTHS[dt.getMonth()]}`;
  return dt.getFullYear() !== new Date(now).getFullYear() ? `${label} ${dt.getFullYear()}` : label;
}

export function rangeLabel(a: number, b: number, now: number): string {
  const la = dayLabel(a, now);
  const lb = dayLabel(b, now);
  return la === lb ? la : `${la} to ${lb}`;
}
