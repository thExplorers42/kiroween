import { NextResponse } from "next/server";
import { normalizeCode } from "./codes";
import { store } from "./store";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function bad(message: string, status = 400) {
  return json({ error: message }, status);
}

export async function loadHouse(rawCode: string) {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  return store().getHousehold(code);
}

export function str(v: unknown, max: number, fallback = ""): string {
  return typeof v === "string" ? v.trim().slice(0, max) : fallback;
}

export function int(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}
