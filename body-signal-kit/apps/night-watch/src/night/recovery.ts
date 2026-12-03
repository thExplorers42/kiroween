// Helpers for recordings that get cut short (locked screen, reload, closed tab).

export interface Gap { at: number; dur: number }

/**
 * Maps audio time to night time. When the wall clock runs ahead of the audio
 * received, the difference is a gap in the night and later audio is shifted by it.
 */
export class GapTracker {
  readonly gaps: Gap[] = [];
  private off = 0;
  private readonly minGap: number;

  constructor(opts: { minGap?: number } = {}) { this.minGap = opts.minGap ?? 5; }

  get offset(): number { return this.off; }
  get missed(): number { let s = 0; for (const g of this.gaps) s += g.dur; return s; }

  /** audioT: audio seconds received so far; wallSec: wall seconds since start. Returns night time. */
  map(audioT: number, wallSec: number): number {
    const behind = wallSec - (audioT + this.off);
    if (behind > this.minGap) {
      this.gaps.push({ at: audioT + this.off, dur: behind });
      this.off += behind;
    }
    return audioT + this.off;
  }
}

export interface RecordingMeta { status?: 'recording' | 'done'; savedAt?: number; recovered?: boolean; duration: number }

/** A recording whose last save is older than staleMs (or never saved) and never finished. */
export function isAbandoned(meta: RecordingMeta, now: number, staleMs = 30000): boolean {
  if (meta.status !== 'recording') return false;
  return meta.savedAt === undefined || now - meta.savedAt > staleMs;
}

/** Close an abandoned session using the duration saved so far. Returns a new object. */
export function finalizeRecovered<S extends RecordingMeta>(
  session: { id: string; startedAt: number; endedAt: number; summary: S },
): { id: string; startedAt: number; endedAt: number; summary: S } {
  return {
    ...session,
    endedAt: session.startedAt + session.summary.duration * 1000,
    summary: { ...session.summary, status: 'done', recovered: true },
  };
}

/** Total and longest missed stretch, or null when under minReport seconds were missed. */
export function missedNote(gaps: Gap[], minReport = 60): { total: number; longest: Gap | null } | null {
  let total = 0, longest: Gap | null = null;
  for (const g of gaps) { total += g.dur; if (!longest || g.dur > longest.dur) longest = g; }
  return total < minReport ? null : { total, longest };
}
