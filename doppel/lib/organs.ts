"use client";
// The twin's organs. Each organ is one technology stitched into Doppel.
// Components call pulse("memory") when that organ does work; the organ strip lights up.
import { useSyncExternalStore } from "react";

export type OrganId = "ear" | "gut" | "memory" | "tongue" | "mouth" | "voicebox" | "nerves";

export const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];

export const ORGANS: { id: OrganId; name: string; tech: string; job: string }[] = [
  { id: "memory", name: "Memory", tech: "text-embedding-3-small", job: "Remembers what you said before and finds the closest past replies." },
  { id: "ear", name: "Ear", tech: "gpt-4o-transcribe-diarize", job: "Hears your voice notes and splits speakers." },
  { id: "tongue", name: "Tongue", tech: "stylometry", job: "Measures your casing, laugh, emoji, length and pet phrases." },
  { id: "mouth", name: "Mouth", tech: "gpt-5.4-mini", job: "Writes new replies from your profile and your own examples." },
  { id: "voicebox", name: "Voice box", tech: "gpt-4o-mini-tts", job: "Reads a draft aloud in a stock voice. Never yours." },
  { id: "nerves", name: "Heart", tech: "Neon Postgres + polling", job: "Keeps a game room beating between you, your twin and a friend." },
  { id: "gut", name: "Gut", tech: "chat export parser", job: "Digests WhatsApp exports and pasted text. Keeps only your lines." },
];

type State = Record<OrganId, { active: number; uses: number; offline?: boolean }>;
const init = (): State =>
  Object.fromEntries(ORGANS.map((o) => [o.id, { active: 0, uses: 0 }])) as State;

let state: State = init();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Light an organ up for `ms`. `offline` marks that the organ fell back to its deterministic stand-in. */
export function pulse(id: OrganId, ms = 1400, offline?: boolean) {
  const prev = state[id];
  state = { ...state, [id]: { active: prev.active + 1, uses: prev.uses + 1, offline: offline ?? prev.offline } };
  emit();
  setTimeout(() => {
    const cur = state[id];
    state = { ...state, [id]: { ...cur, active: Math.max(0, cur.active - 1) } };
    emit();
  }, ms);
}

/** Wrap a promise so the organ glows while it runs. */
export async function using<T>(id: OrganId, work: Promise<T>): Promise<T> {
  const prev = state[id];
  state = { ...state, [id]: { active: prev.active + 1, uses: prev.uses + 1, offline: prev.offline } };
  emit();
  try {
    const out = await work;
    const mode = (out as { mode?: string } | null)?.mode;
    if (mode) state = { ...state, [id]: { ...state[id], offline: mode === "offline" } };
    return out;
  } finally {
    setTimeout(() => {
      const cur = state[id];
      state = { ...state, [id]: { ...cur, active: Math.max(0, cur.active - 1) } };
      emit();
    }, 500);
  }
}

export function useOrgans(): State {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => state,
    () => state,
  );
}
