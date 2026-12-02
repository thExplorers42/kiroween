/** Self-reported signs and STOP-Bang score, kept in this browser only. */
export interface Screening { signs: string[]; stopBang: number | null }

const KEY = 'night-watch.screening';

export function loadScreening(): Screening {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && Array.isArray(v.signs)) return { signs: v.signs.filter((x: unknown) => typeof x === 'string'), stopBang: typeof v.stopBang === 'number' ? v.stopBang : null };
  } catch { /* storage blocked or corrupt */ }
  return { signs: [], stopBang: null };
}

export function saveScreening(s: Screening): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: keep in memory only */ }
}
