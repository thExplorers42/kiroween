// Haunt tiers: full, calm, off. See .kiro/specs/haunt-tiers.
// The pure functions take plain values. The impure edges at the bottom are the
// only places this file touches localStorage, matchMedia or navigator.

export type HauntTier = 'full' | 'calm' | 'off';
export type AutoReason = 'signal' | 'calm-migration';

export interface ReducedSignals {
  reducedMotion: boolean;
  increasedContrast: boolean;
  lowPower: boolean;
}

export const NO_SIGNALS: ReducedSignals = { reducedMotion: false, increasedContrast: false, lowPower: false };

export function detectReducedSignals(
  reducedMotion: boolean,
  increasedContrast: boolean,
  hardwareConcurrency: number | undefined,
): ReducedSignals {
  return {
    reducedMotion,
    increasedContrast,
    lowPower: typeof hardwareConcurrency === 'number' && hardwareConcurrency <= 4,
  };
}

export function parseTier(stored: unknown): HauntTier | null {
  return stored === 'full' || stored === 'calm' || stored === 'off' ? stored : null;
}

const anySignal = (s: ReducedSignals) => s.reducedMotion || s.increasedContrast || s.lowPower;

/** A stored choice wins. Otherwise a device signal gives off, a saved calm flag gives calm, else full. */
export function resolveTier(stored: string | null | undefined, signals: ReducedSignals, legacyCalm: boolean): HauntTier {
  const chosen = parseTier(stored);
  if (chosen) return chosen;
  if (anySignal(signals)) return 'off';
  return legacyCalm ? 'calm' : 'full';
}

/** Why the tier was picked for the user, or null when they chose it or nothing triggered. */
export function autoReason(stored: string | null | undefined, signals: ReducedSignals, legacyCalm: boolean): AutoReason | null {
  if (parseTier(stored)) return null;
  if (anySignal(signals)) return 'signal';
  return legacyCalm ? 'calm-migration' : null;
}

export function effectiveCalm(tier: HauntTier): boolean {
  return tier !== 'full';
}

export function motionOff(tier: HauntTier, reducedMotion: boolean): boolean {
  return tier === 'off' || reducedMotion;
}

// ---------- impure edges ----------

const TIER_KEY = 'itfollows:tier';
const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const MORE_CONTRAST = '(prefers-contrast: more)';

export function loadStoredTier(): string | null {
  try {
    return localStorage.getItem(TIER_KEY);
  } catch {
    return null;
  }
}

export function saveTier(tier: HauntTier): void {
  try {
    localStorage.setItem(TIER_KEY, tier);
  } catch {
    /* blocked or full: the choice stays in memory */
  }
}

export function readHardwareConcurrency(): number | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.hardwareConcurrency;
}

function query(q: string): MediaQueryList | null {
  return typeof matchMedia === 'function' ? matchMedia(q) : null;
}

/** prefers-reduced-motion, prefers-contrast and navigator.hardwareConcurrency, read now. */
export function readSignals(): ReducedSignals {
  return detectReducedSignals(
    !!query(REDUCED_MOTION)?.matches,
    !!query(MORE_CONTRAST)?.matches,
    readHardwareConcurrency(),
  );
}

/** Calls cb when either media preference changes. Returns an unsubscribe function. */
export function watchSignals(cb: (s: ReducedSignals) => void): () => void {
  const lists = [query(REDUCED_MOTION), query(MORE_CONTRAST)].filter((l): l is MediaQueryList => !!l);
  const fire = () => cb(readSignals());
  for (const l of lists) l.addEventListener('change', fire);
  return () => {
    for (const l of lists) l.removeEventListener('change', fire);
  };
}
