import { str } from "./http";
import { isHHMM } from "./time";
import type { Med } from "./types";

export function parseMeds(raw: unknown): Omit<Med, "id">[] | null {
  if (!Array.isArray(raw)) return null;
  const meds: Omit<Med, "id">[] = [];
  for (const m of raw.slice(0, 12) as any[]) {
    const name = str(m?.name, 60);
    const times = Array.isArray(m?.times) ? [...new Set(m.times.filter(isHHMM) as string[])].sort().slice(0, 6) : [];
    if (!name || times.length === 0) continue;
    meds.push({ name, doseLabel: str(m?.doseLabel, 60), times, active: m?.active !== false });
  }
  return meds;
}
