import { describe, expect, it } from 'vitest';
import { createIrBuffer, dbToEnergy, levelWindow, renderIr } from './ir';

const luma = (d: Uint8ClampedArray, w: number, x: number, y: number) => d[(y * w + x) * 4 + 1];

describe('IR pass', () => {
  it('is deterministic for a seed', () => {
    const a = createIrBuffer(64, 48), b = createIrBuffer(64, 48);
    const energy = Float32Array.from({ length: 64 }, (_, i) => (i % 16) / 16);
    renderIr(a, { energy, seed: 3 }); renderIr(b, { energy, seed: 3 });
    expect(Array.from(a.data)).toEqual(Array.from(b.data));
  });

  it('renders loud sound hot white and silence as dark noise', () => {
    const w = 64, h = 48, buf = createIrBuffer(w, h);
    const energy = Float32Array.from({ length: 64 }, (_, i) => (i < 32 ? 0 : 1));
    renderIr(buf, { energy, seed: 1, noise: 0 });
    const cy = Math.round(h * 0.56);
    expect(luma(buf.data, w, 48, cy)).toBeGreaterThan(200);
    expect(luma(buf.data, w, 12, cy)).toBeLessThan(110);
  });

  it('is monochrome grey-green: green leads, red and blue trail', () => {
    const buf = createIrBuffer(8, 8);
    renderIr(buf, { energy: [0.5], seed: 1, noise: 0 });
    const [r, g, b] = buf.data;
    expect(g).toBeGreaterThanOrEqual(r);
    expect(g).toBeGreaterThanOrEqual(b);
  });

  it('whiteout overexposes the frame (day-mode switch)', () => {
    const buf = createIrBuffer(16, 12);
    renderIr(buf, { energy: [0], seed: 1, whiteout: 1 });
    expect(Math.min(...Array.from(buf.data))).toBeGreaterThan(240);
  });

  it('maps dB over the floor to energy and clamps', () => {
    expect(dbToEnergy(-5)).toBe(0);
    expect(dbToEnergy(22)).toBeCloseTo(0.5, 2);
    expect(dbToEnergy(90)).toBe(1);
  });

  it('windows the level track and leaves gaps and out-of-range time dark', () => {
    const level: [number, number][] = [[0, 44], [10, 0], [20, 44]];
    const out = levelWindow(level, -30, 60, 9);
    expect(out[0]).toBe(0); // before the recording
    expect(out[3]).toBe(1); // 0-10 s loud
    expect(out[4]).toBe(0); // 10-20 s quiet
    expect(out[5]).toBe(1);
    expect(out[8]).toBe(0); // long after the last window
    expect(levelWindow([], 0, 10, 4).every((v) => v === 0)).toBe(true);
  });
});
