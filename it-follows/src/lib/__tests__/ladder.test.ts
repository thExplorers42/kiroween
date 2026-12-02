import { describe, expect, it } from 'vitest';
import { echoOpacity, echoStrength, vignetteOpacity, vignetteVisible, type VignetteInput } from '../ladder';

const H = 3_600_000;
const base: VignetteInput = { tier: 'full', etaMs: 6 * H, caught: false, onMap: true, hasUserPoint: true, bearingDeg: 45 };

describe('echoStrength', () => {
  it('follows the 36 h to 12 h band', () => {
    expect(echoStrength(40 * H)).toBe(0);
    expect(echoStrength(36 * H)).toBe(0);
    expect(echoStrength(24 * H)).toBeCloseTo(0.5, 10);
    expect(echoStrength(12 * H)).toBe(1);
    expect(echoStrength(2 * H)).toBe(1);
    expect(echoStrength(0)).toBe(1);
  });
  it('treats NaN and Infinity as far away', () => {
    expect(echoStrength(NaN)).toBe(0);
    expect(echoStrength(Infinity)).toBe(0);
  });
  it('caps the echo at 0.35 opacity', () => {
    expect(echoOpacity(1)).toBeCloseTo(0.35, 10);
    expect(echoOpacity(0)).toBe(0);
  });
});

describe('vignette', () => {
  it('is hidden at 12 h and shown just under', () => {
    expect(vignetteVisible({ ...base, etaMs: 12 * H })).toBe(false);
    const just = { ...base, etaMs: 12 * H - 60_000 };
    expect(vignetteVisible(just)).toBe(true);
    expect(vignetteOpacity(just.etaMs)).toBeLessThan(0.01);
    expect(vignetteOpacity(just.etaMs)).toBeGreaterThan(0);
  });
  it('is hidden when caught or at ETA 0 while caught', () => {
    expect(vignetteVisible({ ...base, etaMs: 0, caught: true })).toBe(false);
  });
  it('reaches 0.85 at ETA 0', () => {
    expect(vignetteOpacity(0)).toBe(0.85);
    expect(vignetteOpacity(-5)).toBe(0.85);
    expect(vignetteOpacity(12 * H)).toBe(0);
  });
  it('is hidden off the map, without a user point, or without a bearing', () => {
    expect(vignetteVisible({ ...base, onMap: false })).toBe(false);
    expect(vignetteVisible({ ...base, hasUserPoint: false })).toBe(false);
    expect(vignetteVisible({ ...base, bearingDeg: NaN })).toBe(false);
  });
  it('is hidden in calm and off', () => {
    expect(vignetteVisible({ ...base, tier: 'calm' })).toBe(false);
    expect(vignetteVisible({ ...base, tier: 'off' })).toBe(false);
  });
});
