import type { AppData, Mode } from './types';
import { DEFAULT_SETTINGS } from './types';

const key = (m: Mode) => `itfollows:v1:${m}`;
const MODE_KEY = 'itfollows:v1:mode';

export function emptyData(mode: Mode): AppData {
  return {
    version: 1, mode, walks: [], stalls: [], settings: { ...DEFAULT_SETTINGS },
    clockOffset: 0, lastGlimpseAt: 0, lastTapeAt: 0, onboarded: false, createdAt: Date.now(),
  };
}

export function load(mode: Mode): AppData | null {
  try {
    const raw = localStorage.getItem(key(mode));
    if (!raw) return null;
    const d = JSON.parse(raw) as AppData;
    if (d.version !== 1) return null;
    d.settings = { ...DEFAULT_SETTINGS, ...d.settings };
    d.lastTapeAt ??= 0;
    d.onboarded ??= true;
    return d;
  } catch {
    return null;
  }
}

export function save(d: AppData) {
  try {
    localStorage.setItem(key(d.mode), JSON.stringify(d));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

export function loadMode(): Mode | null {
  try {
    const m = localStorage.getItem(MODE_KEY);
    return m === 'demo' || m === 'real' ? m : null;
  } catch {
    return null;
  }
}

export function saveMode(m: Mode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    /* ignore */
  }
}

export function wipe(mode: Mode) {
  try {
    localStorage.removeItem(key(mode));
  } catch {
    /* ignore */
  }
}
