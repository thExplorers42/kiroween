import { describe, expect, it } from 'vitest';
import { approachSector, approachText, sectorAnchor, type Sector } from '../approach';

const order: Sector[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

describe('approachSector', () => {
  it('maps the eight centre bearings', () => {
    order.forEach((s, i) => expect(approachSector(i * 45)).toBe(s));
  });
  it('rounds boundaries clockwise', () => {
    order.forEach((_s, i) => expect(approachSector(i * 45 + 22.5)).toBe(order[(i + 1) % 8]));
    expect(approachSector(22.4)).toBe('N');
  });
  it('handles negative and large bearings', () => {
    expect(approachSector(-90)).toBe('W');
    expect(approachSector(450)).toBe('E');
    expect(approachSector(-22.5)).toBe('N');
  });
  it('gives null for NaN and Infinity', () => {
    expect(approachSector(NaN)).toBeNull();
    expect(approachSector(Infinity)).toBeNull();
  });
});

describe('approachText and anchors', () => {
  it('names the side', () => {
    expect(approachText('NE')).toBe('It is coming from the north-east.');
    expect(approachText('S')).toBe('It is coming from the south.');
  });
  it('puts north at the top', () => {
    expect(sectorAnchor('N')).toEqual({ x: 50, y: 0 });
    expect(sectorAnchor('E')).toEqual({ x: 100, y: 50 });
    expect(sectorAnchor('SW')).toEqual({ x: 0, y: 100 });
  });
});
