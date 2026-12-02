import { NextResponse } from "next/server";
import { normalizeCode } from "./codes";
import { store } from "./store";
import { ensurePreviewHousehold } from "./preview";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function bad(message: string, status = 400) {
  return json({ error: message }, status);
}

/**
 * Finds a household by either of its two codes. The family code (`id`) opens everything; the device code only
 * what the kitchen machine needs. Routes that change family settings use `loadFamilyHouse` instead.
 */
export async function loadHouse(rawCode: string) {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  await ensurePreviewHousehold(code);
  return (await store().getHousehold(code)) ?? (await store().getHouseholdByDeviceCode(code));
}

/** Family-only routes: the device code is not enough. */
export async function loadFamilyHouse(rawCode: string) {
  const code = normalizeCode(rawCode);
  if (!code) return null;
  await ensurePreviewHousehold(code);
  return store().getHousehold(code);
}

export function str(v: unknown, max: number, fallback = ""): string {
  return typeof v === "string" ? v.trim().slice(0, max) : fallback;
}

export function int(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}
