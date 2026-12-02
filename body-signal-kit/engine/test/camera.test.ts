import { describe, expect, it } from 'vitest';
import { fingerCoverage, gaussian, mulberry32, reduceRgba } from '../src';

function rgba(pixels: [number, number, number][]): Uint8ClampedArray {
  const d = new Uint8ClampedArray(pixels.length * 4);
  pixels.forEach(([r, g, b], i) => { d.set([r, g, b, 255], i * 4); });
  return d;
}

describe('reduceRgba', () => {
  it('returns the colour and zero spread for a uniform buffer', () => {
    const out = reduceRgba(rgba(Array.from({ length: 24 * 18 }, () => [180, 40, 30])));
    expect(out.r).toBeCloseTo(180, 9);
    expect(out.g).toBeCloseTo(40, 9);
    expect(out.b).toBeCloseTo(30, 9);
    expect(out.lumaStd).toBeCloseTo(0, 6);
  });
  it('averages channels and measures luma spread on a black and white pair', () => {
    const out = reduceRgba(rgba([[0, 0, 0], [255, 255, 255]]));
    expect(out.r).toBeCloseTo(127.5, 9);
    expect(out.lumaStd).toBeCloseTo(127.5, 6);
  });
  it('matches a direct mean on a seeded random buffer and ignores alpha', () => {
    const rand = mulberry32(21);
    const px = Array.from({ length: 432 }, () => [0, 0, 0].map(() => Math.floor(rand() * 256)) as [number, number, number]);
    const d = rgba(px);
    for (let i = 3; i < d.length; i += 4) d[i] = Math.floor(rand() * 256);
    const out = reduceRgba(d);
    expect(out.r).toBeCloseTo(px.reduce((s, p) => s + p[0], 0) / px.length, 9);
    expect(out.g).toBeCloseTo(px.reduce((s, p) => s + p[1], 0) / px.length, 9);
    expect(out.b).toBeCloseTo(px.reduce((s, p) => s + p[2], 0) / px.length, 9);
    expect(out.lumaStd).toBeGreaterThan(30);
  });
  it('works with a plain Uint8Array', () => {
    expect(reduceRgba(new Uint8Array([10, 20, 30, 255, 30, 40, 50, 255])).g).toBeCloseTo(30, 9);
  });
});

describe('fingerCoverage', () => {
  it('is high for a red, bright, uniform frame', () => {
    expect(fingerCoverage({ r: 200, g: 60, b: 50, lumaStd: 5 })).toBeGreaterThan(0.9);
  });
  it('is zero for a grey frame, a dark red frame and a busy frame', () => {
    expect(fingerCoverage({ r: 120, g: 120, b: 120, lumaStd: 5 })).toBe(0);
    expect(fingerCoverage({ r: 30, g: 5, b: 5, lumaStd: 5 })).toBe(0);
    expect(fingerCoverage({ r: 200, g: 60, b: 50, lumaStd: 45 })).toBe(0);
  });
  it('stays within 0..1 and rises with redness on seeded frames', () => {
    const rand = mulberry32(8);
    for (let i = 0; i < 200; i++) {
      const v = fingerCoverage({ r: rand() * 300, g: rand() * 300, b: rand() * 300, lumaStd: Math.abs(gaussian(rand)) * 30 });
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    const base = { g: 60, b: 50, lumaStd: 8 };
    expect(fingerCoverage({ ...base, r: 100 })).toBeLessThan(fingerCoverage({ ...base, r: 130 }));
  });
});
