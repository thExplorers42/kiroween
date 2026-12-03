import type { Memory } from "./types.ts";

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Cleans what the family typed under "What the spirit knows". Returns null when it is not a memory object. */
export function parseMemory(raw: unknown): Memory | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const people = list(r.people)
    .slice(0, 12)
    .map((p: any) => ({ name: clip(p?.name, 40), relation: clip(p?.relation, 30).toLowerCase(), phone: clip(p?.phone, 24).replace(/[^\d+()\s-]/g, "") }))
    .filter((p) => p.name);
  const places = list(r.places)
    .slice(0, 12)
    .map((p: any) => ({ name: clip(p?.name, 40), address: clip(p?.address, 160) }))
    .filter((p) => p.name);
  const notes = list(r.notes)
    .slice(0, 12)
    .map((n) => clip(n, 160))
    .filter(Boolean);
  const routines = list(r.routines)
    .slice(0, 12)
    .map((p: any) => ({ name: clip(p?.name, 60), when: clip(p?.when, 80) }))
    .filter((p) => p.name);
  return { people, places, notes, routines };
}
