import { afterEach, describe, expect, it, vi } from 'vitest';
import { NO_SIGNALS, autoReason, loadStoredTier, parseTier, resolveTier, saveTier, type ReducedSignals } from '../tier';

const only = (k: keyof ReducedSignals): ReducedSignals => ({ ...NO_SIGNALS, [k]: true });

afterEach(() => vi.unstubAllGlobals());

describe('resolveTier table', () => {
  const stored = ['full', 'calm', 'off', 'loud', '', null] as const;
  const sigs: [string, ReducedSignals][] = [
    ['none', NO_SIGNALS],
    ['reduced motion', only('reducedMotion')],
    ['more contrast', only('increasedContrast')],
    ['low power', only('lowPower')],
  ];
  for (const s of stored) {
    for (const [name, sig] of sigs) {
      for (const legacy of [false, true]) {
        it(`stored ${JSON.stringify(s)}, signal ${name}, legacy calm ${legacy}`, () => {
          const valid = parseTier(s);
          const want = valid ?? (name !== 'none' ? 'off' : legacy ? 'calm' : 'full');
          expect(resolveTier(s, sig, legacy)).toBe(want);
        });
      }
    }
  }
});

describe('autoReason', () => {
  it('names the cause', () => {
    expect(autoReason(null, only('lowPower'), true)).toBe('signal');
    expect(autoReason(null, NO_SIGNALS, true)).toBe('calm-migration');
    expect(autoReason(null, NO_SIGNALS, false)).toBeNull();
    expect(autoReason('full', only('reducedMotion'), true)).toBeNull();
  });
});

describe('storage failures', () => {
  const broken = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('blocked'); },
  };
  it('reads null and still resolves when localStorage throws', () => {
    vi.stubGlobal('localStorage', broken);
    expect(loadStoredTier()).toBeNull();
    expect(resolveTier(loadStoredTier(), only('reducedMotion'), false)).toBe('off');
  });
  it('does not throw when the write fails', () => {
    vi.stubGlobal('localStorage', broken);
    expect(() => saveTier('calm')).not.toThrow();
  });
  it('round-trips through storage', () => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
    saveTier('off');
    expect(m.get('itfollows:tier')).toBe('off');
    expect(loadStoredTier()).toBe('off');
  });
});
