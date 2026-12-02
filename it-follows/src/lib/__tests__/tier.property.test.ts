import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { autoReason, detectReducedSignals, effectiveCalm, motionOff, resolveTier, type HauntTier } from '../tier';

const tier = fc.constantFrom<HauntTier>('full', 'calm', 'off');
const signals = fc.record({ reducedMotion: fc.boolean(), increasedContrast: fc.boolean(), lowPower: fc.boolean() });
const stored = fc.oneof(tier, fc.string(), fc.constant(null), fc.constant(undefined));

describe('tier properties', () => {
  it('P1 detects signals from raw inputs', () => {
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.option(fc.integer({ min: -4, max: 64 }), { nil: undefined }), (m, c, h) => {
        const s = detectReducedSignals(m, c, h);
        expect(s.reducedMotion).toBe(m);
        expect(s.increasedContrast).toBe(c);
        expect(s.lowPower).toBe(h !== undefined && h <= 4);
      }),
      { numRuns: 200 },
    );
  });

  it('P2 resolves by priority: stored, signal, legacy calm, full', () => {
    fc.assert(
      fc.property(stored, signals, fc.boolean(), (st, sig, legacy) => {
        const got = resolveTier(st, sig, legacy);
        const any = sig.reducedMotion || sig.increasedContrast || sig.lowPower;
        if (st === 'full' || st === 'calm' || st === 'off') expect(got).toBe(st);
        else if (any) expect(got).toBe('off');
        else expect(got).toBe(legacy ? 'calm' : 'full');
      }),
      { numRuns: 300 },
    );
  });

  it('P2b autoReason is null exactly when a valid choice exists or nothing triggered', () => {
    fc.assert(
      fc.property(stored, signals, fc.boolean(), (st, sig, legacy) => {
        const r = autoReason(st, sig, legacy);
        const valid = st === 'full' || st === 'calm' || st === 'off';
        const any = sig.reducedMotion || sig.increasedContrast || sig.lowPower;
        if (valid || (!any && !legacy)) expect(r).toBeNull();
        else expect(r).toBe(any ? 'signal' : 'calm-migration');
      }),
    );
  });

  it('P3 effective calm is anything but full', () => {
    fc.assert(fc.property(tier, (t) => { expect(effectiveCalm(t)).toBe(t !== 'full'); }));
  });

  it('P4 motion is off in the off tier or with reduced motion', () => {
    fc.assert(fc.property(tier, fc.boolean(), (t, r) => { expect(motionOff(t, r)).toBe(t === 'off' || r); }));
  });
});
