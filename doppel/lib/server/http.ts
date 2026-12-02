// Small HTTP helpers shared by route handlers. Server only.
import "server-only";
import { createHash } from "node:crypto";
import type { ApiError } from "@/lib/types";
import { ipHashFor, utcDayOf } from "@/lib/privacy";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

export function bad(code: string): never {
  throw new HttpError(400, code);
}

export function json<T>(body: T, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

export function error(status: number, code: string): Response {
  return json<ApiError>({ error: code }, status);
}

/** Wrap a handler: HttpError -> its status, anything else -> 500 without details. */
export function handle<A extends unknown[]>(
  fn: (...args: A) => Promise<Response>,
  unexpected: { status: number; code: string } = { status: 500, code: "internal" },
) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return error(e.status, e.code);
      console.error("[doppel] route error:", errKind(e));
      return error(unexpected.status, unexpected.code);
    }
  };
}

/** For DB-backed routes: an unexpected failure is almost always the DB being unreachable. */
export const DB_DOWN = { status: 503, code: "db_unavailable" };

/** Read a JSON body with a byte cap. */
export async function readJson(req: Request, maxBytes = 64_000): Promise<unknown> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) throw new HttpError(413, "too_large");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "too_large");
  try {
    return JSON.parse(text);
  } catch {
    bad("invalid_json");
  }
}

export function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  const first = xff?.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip")?.trim() || "unknown";
}

export function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export function ipHash(req: Request): string {
  return ipHashFor(clientIp(req), utcDayOf(Date.now()));
}

/** What may be logged about an error: its class and status, never its message (messages can quote model output or user text). */
export function errKind(e: unknown): string {
  if (e instanceof HttpError) return `HttpError ${e.status}`;
  if (e instanceof Error) return `${e.name}${(e as { status?: number }).status ? ` ${(e as { status?: number }).status}` : ""}`;
  return "unknown";
}
