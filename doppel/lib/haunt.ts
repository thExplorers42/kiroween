"use client";
import { useSyncExternalStore } from "react";

export type Haunt = "full" | "calm" | "off";

export const HAUNT_KEY = "doppel.haunt.v1";
/** Server and hydration snapshot, so markup matches before the client reads the device. */
export const SERVER_HAUNT: Haunt = "full";
export const HAUNT_ORDER: readonly Haunt[] = ["full", "calm", "off"];

export type HauntSignals = {
  stored: unknown;
  reducedMotion: boolean;
  moreContrast: boolean;
  cores: number;
  webgl2: boolean;
};

/** Pure. A valid stored choice wins. Otherwise off, then calm, then full. Mirrored by HAUNT_INIT in app/layout.tsx. */
export function resolveHaunt(s: HauntSignals): Haunt {
  if (s.stored === "full" || s.stored === "calm" || s.stored === "off") return s.stored;
  if (s.reducedMotion || s.moreContrast) return "off";
  if (s.cores <= 4 || !s.webgl2) return "calm";
  return "full";
}

function media(q: string): boolean {
  try { return typeof matchMedia === "function" && matchMedia(q).matches; } catch { return false; }
}

/** True when the browser asks for less motion or more contrast. Browser only, false on the server. */
export function prefersLessMotion(): boolean {
  if (typeof window === "undefined") return false;
  return media("(prefers-reduced-motion: reduce)") || media("(prefers-contrast: more)");
}

function hasWebgl2(): boolean {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; }
}

function readStored(): string | null {
  try { return localStorage.getItem(HAUNT_KEY); } catch { return null; }
}

function writeAttribute(h: Haunt): void {
  if (typeof document !== "undefined") document.documentElement.dataset.haunt = h;
}

let applied = false;

/** Reads the device, sets the attribute once on the first call in the browser. */
function resolveNow(): Haunt {
  const h = resolveHaunt({
    stored: readStored(),
    reducedMotion: media("(prefers-reduced-motion: reduce)"),
    moreContrast: media("(prefers-contrast: more)"),
    cores: typeof navigator !== "undefined" && typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 8,
    webgl2: hasWebgl2(),
  });
  if (!applied) { applied = true; writeAttribute(h); }
  return h;
}

export function getHaunt(): Haunt {
  if (typeof window === "undefined") return SERVER_HAUNT;
  return resolveNow();
}

const subs = new Set<() => void>();

export function setHaunt(h: Haunt): void {
  if (typeof window === "undefined") return;
  applied = true;
  try { localStorage.setItem(HAUNT_KEY, h); } catch { /* holds for this page life only */ }
  writeAttribute(h);
  subs.forEach((f) => f());
}

export function subscribe(f: () => void): () => void {
  subs.add(f);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== HAUNT_KEY && e.key !== null) return;
    writeAttribute(resolveNow());
    subs.forEach((g) => g());
  };
  window.addEventListener("storage", onStorage);
  return () => { subs.delete(f); window.removeEventListener("storage", onStorage); };
}

export function useHaunt(): Haunt {
  return useSyncExternalStore(subscribe, getHaunt, () => SERVER_HAUNT);
}

/** Arrow key movement with wrap. Other keys return the current tier. */
export function nextHaunt(current: Haunt, key: string): Haunt {
  const i = HAUNT_ORDER.indexOf(current);
  if (key === "ArrowRight" || key === "ArrowDown") return HAUNT_ORDER[(i + 1) % HAUNT_ORDER.length];
  if (key === "ArrowLeft" || key === "ArrowUp") return HAUNT_ORDER[(i + HAUNT_ORDER.length - 1) % HAUNT_ORDER.length];
  return current;
}
