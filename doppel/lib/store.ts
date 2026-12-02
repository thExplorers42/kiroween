"use client";
// Browser-only persistence. The twin never leaves this device except as a
// short-lived TwinBrief per request (and a game room's brief, max 24 h).
import { useSyncExternalStore } from "react";
import type { Twin } from "./types.ts";
import { replacement, type ReplacementInput } from "./replacement.ts";

const K = {
  consent: "doppel.consent.v1",
  twin: "doppel.twin.v1",
  rooms: "doppel.rooms.v1",
  stats: "doppel.stats.v1",
};

export type Stats = ReplacementInput & {
  /** Solo "spot the real Mara": rounds played and how often you were fooled. */
  soloRounds: number;
  soloFooled: number;
  /** Your own replies vs your twin's, likeness readings (last 50). */
  yourLikeness: number[];
  twinLikeness: number[];
};
const emptyStats = (): Stats => ({
  draftsCopied: 0, suggested: 0, twinFirst: 0, inboxReplies: 0, inboxByTwin: 0, friendGuesses: 0, friendPickedTwin: 0,
  soloRounds: 0, soloFooled: 0, yourLikeness: [], twinLikeness: [],
});

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// ---- tiny reactive cache so components re-render on change ----
let version = 0;
const subs = new Set<() => void>();
const bump = () => { version++; cache.clear(); subs.forEach((f) => f()); };
const cache = new Map<string, unknown>();
function cached<T>(key: string, fallback: T): T {
  if (!cache.has(key)) cache.set(key, read(key, fallback));
  return cache.get(key) as T;
}
function subscribe(f: () => void) {
  subs.add(f);
  const onStorage = () => bump();
  window.addEventListener("storage", onStorage);
  return () => { subs.delete(f); window.removeEventListener("storage", onStorage); };
}

export type Consent = { at: number; ownWriting: true; labelling: true };

export function getConsent(): Consent | null { return cached<Consent | null>(K.consent, null); }
export function setConsent(c: Consent) { write(K.consent, c); bump(); }

export function getTwin(): Twin | null { return cached<Twin | null>(K.twin, null); }
/** Saves the twin. If the browser is out of space, drops the vectors (retrieval falls back to lexical). */
export function saveTwin(t: Twin): { ok: boolean; droppedVectors: boolean } {
  if (write(K.twin, t)) { bump(); return { ok: true, droppedVectors: false }; }
  const slim = { ...t, vectors: undefined };
  const ok = write(K.twin, slim);
  bump();
  return { ok, droppedVectors: true };
}

export function getRooms(): Record<string, string> { return cached<Record<string, string>>(K.rooms, {}); }
export function saveRoom(code: string, hostToken: string) { write(K.rooms, { ...getRooms(), [code]: hostToken }); bump(); }
const DEMO_ROOMS = "doppel.demorooms.v1";
/** Rooms hosted with Mara's demo twin never count toward your replacement meter. */
export function markDemoRoom(code: string) { write(DEMO_ROOMS, [...new Set([...read<string[]>(DEMO_ROOMS, []), code])].slice(-50)); }
export function isDemoRoom(code: string): boolean { return read<string[]>(DEMO_ROOMS, []).includes(code); }
export function forgetRoom(code: string) { const r = { ...getRooms() }; delete r[code]; write(K.rooms, r); bump(); }

export function getStats(): Stats { return { ...emptyStats(), ...cached<Partial<Stats>>(K.stats, {}) }; }
export function updateStats(fn: (s: Stats) => Stats) { write(K.stats, fn(getStats())); bump(); }

/** One tap: delete hosted rooms on the server, then everything on this device. */
export async function wipeAll(): Promise<{ roomsDeleted: number; roomsFailed: number }> {
  const rooms = getRooms();
  let roomsDeleted = 0;
  let roomsFailed = 0;
  await Promise.all(
    Object.entries(rooms).map(async ([code, hostToken]) => {
      try {
        const r = await fetch(`/api/rooms/${code}`, {
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ hostToken }),
        });
        if (r.ok || r.status === 404) roomsDeleted++; else roomsFailed++;
      } catch { roomsFailed++; /* offline: the room expires in 24 h anyway */ }
    }),
  );
  try {
    Object.keys(localStorage).filter((k) => k.startsWith("doppel.")).forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
  } catch { /* nothing stored */ }
  bump();
  return { roomsDeleted, roomsFailed };
}

/** Re-render when any Doppel storage changes. Returns a version number. */
export function useStore(): number {
  return useSyncExternalStore(subscribe, () => version, () => -1);
}

/** False during SSR and hydration, true after. Reads of localStorage must wait for it. */
export function useHydrated(): boolean { return useStore() !== -1; }
export function useTwin(): { ready: boolean; twin: Twin | null } {
  const ready = useHydrated();
  return { ready, twin: ready ? getTwin() : null };
}
export function useConsent(): { ready: boolean; consent: Consent | null } {
  const ready = useHydrated();
  return { ready, consent: ready ? getConsent() : null };
}
export function useStats(): Stats {
  const ready = useHydrated();
  return ready ? getStats() : emptyStats();
}

export function useReplacement() {
  return replacement(useStats());
}
