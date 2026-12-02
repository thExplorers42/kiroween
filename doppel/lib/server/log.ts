// Structured server log that can only carry the fields allowed by consent-and-labelling.md.
import "server-only";

export type OfflineReason = "no_key" | "rate_limited" | "daily_cap" | "timeout" | "bad_output";

export type LogFields = {
  route?: string;
  mode?: "model" | "offline";
  status?: number;
  ms?: number;
  reason?: OfflineReason;
  count?: number;
  room?: string;
  /** Error name only, never a message. */
  err?: string;
};

export function log(event: string, fields: LogFields = {}): void {
  const safe: Record<string, string | number> = {};
  for (const k of ["route", "mode", "status", "ms", "reason", "count", "room", "err"] as const) {
    const v = fields[k];
    if (typeof v === "string" || typeof v === "number") safe[k] = v;
  }
  console.warn("[doppel]", event, JSON.stringify(safe));
}
