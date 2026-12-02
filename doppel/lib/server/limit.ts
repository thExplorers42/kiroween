// Per-IP rate limits and a global daily cap, stored in Neon. Server only.
// If the DB is unreachable we fall back to a smaller in-memory limit per instance.
import "server-only";
import { db } from "./db";
import { ipHash } from "./http";

export const CAPS = {
  ipPerMinute: 20,
  ipPerDay: 300,
  globalPerDay: 6000,
  roomsPerHour: 20,
  // per-instance fallback when the DB is down
  memPerMinute: 10,
  memPerDay: 100,
} as const;

export type LimitResult = { ok: true } | { ok: false; reason: "ip_minute" | "ip_day" | "global_day" | "rooms_hour" };

type Window = { key: string; seconds: number | "utc_day"; max: number; reason: Exclude<LimitResult, { ok: true }>["reason"] };

function windowEnd(seconds: number | "utc_day", now = Date.now()): Date {
  if (seconds === "utc_day") {
    const d = new Date(now);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));
  }
  return new Date(now + seconds * 1000);
}

// ---- in-memory fallback ----
const mem = new Map<string, { count: number; end: number }>();

function memHit(windows: Window[], weight: number): LimitResult {
  const now = Date.now();
  if (mem.size > 5000) for (const [k, v] of mem) if (v.end < now) mem.delete(k);
  const results = windows.map((w) => {
    const cur = mem.get(w.key);
    const entry = !cur || cur.end < now ? { count: 0, end: windowEnd(w.seconds, now).getTime() } : cur;
    entry.count += weight;
    mem.set(w.key, entry);
    return { w, count: entry.count };
  });
  for (const { w, count } of results) if (count > w.max) return { ok: false, reason: w.reason };
  return { ok: true };
}

// ---- DB-backed fixed windows ----
async function dbHit(windows: Window[], weight: number): Promise<LimitResult> {
  const sql = await db();
  const queries = windows.map(
    (w) => sql`
      INSERT INTO hits (key, count, window_end) VALUES (${w.key}, ${weight}, ${windowEnd(w.seconds).toISOString()})
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN hits.window_end <= now() THEN EXCLUDED.count ELSE hits.count + EXCLUDED.count END,
        window_end = CASE WHEN hits.window_end <= now() THEN EXCLUDED.window_end ELSE hits.window_end END
      RETURNING count`,
  );
  if (Math.random() < 0.02) queries.push(sql`DELETE FROM hits WHERE window_end < now() - interval '1 hour'`);
  const res = (await sql.transaction(queries)) as unknown as { count: number }[][];
  for (let i = 0; i < windows.length; i++) {
    const count = Number(res[i]?.[0]?.count ?? 0);
    if (count > windows[i].max) return { ok: false, reason: windows[i].reason };
  }
  return { ok: true };
}

async function hit(windows: Window[], memWindows: Window[], weight: number): Promise<LimitResult> {
  try {
    return await dbHit(windows, weight);
  } catch {
    return memHit(memWindows, weight);
  }
}

/**
 * Count `weight` model calls for this request's IP (TTS/transcribe use weight 3).
 * Returns ok:false when any limit is exceeded.
 */
export async function limitModel(req: Request, weight = 1): Promise<LimitResult> {
  const ip = ipHash(req);
  const day = new Date().toISOString().slice(0, 10);
  return hit(
    [
      { key: `m:${ip}`, seconds: 60, max: CAPS.ipPerMinute, reason: "ip_minute" },
      { key: `d:${ip}`, seconds: 86_400, max: CAPS.ipPerDay, reason: "ip_day" },
      { key: `g:${day}`, seconds: "utc_day", max: CAPS.globalPerDay, reason: "global_day" },
    ],
    [
      { key: `m:${ip}`, seconds: 60, max: CAPS.memPerMinute, reason: "ip_minute" },
      { key: `d:${ip}`, seconds: 86_400, max: CAPS.memPerDay, reason: "ip_day" },
    ],
    weight,
  );
}

/** Room creation: max 6 per IP per hour. */
export async function limitRoomCreate(req: Request): Promise<LimitResult> {
  const w: Window[] = [{ key: `r:${ipHash(req)}`, seconds: 3600, max: CAPS.roomsPerHour, reason: "rooms_hour" }];
  return hit(w, w, 1);
}
