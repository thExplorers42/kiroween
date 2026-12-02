// Pure privacy helpers. Safe under plain Node for tests; the server wrappers live in lib/server/.
import { createHash } from "node:crypto";

/** UTC calendar day as YYYY-MM-DD. */
export function utcDayOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** SHA-256 of the IP with the UTC day as salt, so the same visitor hashes differently each day. 32 hex chars. */
export function ipHashFor(ip: string, utcDay: string): string {
  return createHash("sha256").update(`doppel-ip:${utcDay}:${ip}`).digest("hex").slice(0, 32);
}
