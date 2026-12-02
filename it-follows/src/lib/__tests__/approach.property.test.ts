import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { approachSector, approachText, type Sector } from '../approach';

const sectors: Sector[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

describe('approach properties', () => {
  it('P7 is total on finite bearings and periodic by 360', () => {
    fc.assert(
      fc.property(fc.double({ min: -1e5, max: 1e5, noNaN: true }), (b) => {
        const s = approachSector(b);
        expect(s).not.toBeNull();
        // Avoid float noise exactly on a boundary: compare away from multiples of 22.5.
        const r = (((b % 22.5) + 22.5) % 22.5);
        if (r > 1e-6 && 22.5 - r > 1e-6) {
          expect(approachSector(b + 360)).toBe(s);
          expect(approachSector(b - 360)).toBe(s);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('P8 text names the side with no dash or exclamation', () => {
    fc.assert(
      fc.property(fc.constantFrom(...sectors), (s) => {
        const t = approachText(s);
        expect(t).toMatch(/^It is coming from the (north|north-east|east|south-east|south|south-west|west|north-west)\.$/);
        expect(t).not.toMatch(/[—–!]/);
      }),
    );
  });
});
