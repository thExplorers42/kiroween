// The numbers of the escalation ladder (design-system.md). Pure.
//   ETA over 36 h: nothing.
//   36 h to 12 h: a faint cold second heartbeat (echo).
//   under 12 h:   the lamps go out on the map edge on Its side.
import type { HauntTier } from './tier';

const HOUR = 3_600_000;
export const ECHO_FAR_MS = 36 * HOUR;
export const LAMPS_OUT_MS = 12 * HOUR;
export const LAMPS_OUT_MAX = 0.85;
export const ECHO_MAX_ALPHA = 0.35;

/** 0 at 36 h or more, 1 at 12 h or less, linear between. NaN and Infinity give 0. */
export function echoStrength(etaMs: number): number {
  if (!Number.isFinite(etaMs)) return 0;
  return Math.max(0, Math.min(1, (ECHO_FAR_MS - etaMs) / (ECHO_FAR_MS - LAMPS_OUT_MS)));
}

export function echoOpacity(strength: number): number {
  return Math.max(0, Math.min(1, strength || 0)) * ECHO_MAX_ALPHA;
}

export interface VignetteInput {
  tier: HauntTier;
  etaMs: number;
  caught: boolean;
  onMap: boolean;
  hasUserPoint: boolean;
  /** NaN when your last point and Its point coincide. */
  bearingDeg: number;
}

/** Full tier only, under 12 h, and only when there is a side to darken. */
export function vignetteVisible(i: VignetteInput): boolean {
  return (
    i.tier === 'full' &&
    i.etaMs < LAMPS_OUT_MS &&
    !i.caught &&
    i.onMap &&
    i.hasUserPoint &&
    Number.isFinite(i.bearingDeg)
  );
}

/** 0 at 12 h, 0.85 at 0, linear, clamped. */
export function vignetteOpacity(etaMs: number): number {
  if (Number.isNaN(etaMs)) return 0;
  return Math.max(0, Math.min(LAMPS_OUT_MAX, LAMPS_OUT_MAX * (1 - etaMs / LAMPS_OUT_MS)));
}
