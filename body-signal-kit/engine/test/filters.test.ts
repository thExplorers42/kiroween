import { describe, expect, it } from 'vitest';
import { bandpass, detrend, filterArray, gaussian, highpass4, lowpass4, mulberry32, UniformResampler } from '../src';

function sine(f: number, fs: number, seconds: number, amp = 1): Float64Array {
  const n = Math.round(fs * seconds); const x = new Float64Array(n);
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * f * i) / fs);
  return x;
}
function rmsTail(x: ArrayLike<number>, from: number): number {
  let s = 0; for (let i = from; i < x.length; i++) s += x[i] ** 2; return Math.sqrt(s / (x.length - from));
}

describe('bandpass 0.7-3.5 Hz at 30 Hz', () => {
  const fs = 30;
  it('passes a 1.2 Hz pulse almost unchanged', () => {
    const y = filterArray(bandpass(fs, 0.7, 3.5), sine(1.2, fs, 30));
    expect(rmsTail(y, fs * 10)).toBeGreaterThan(0.6);
  });
  it('removes slow baseline drift (0.1 Hz)', () => {
    const y = filterArray(bandpass(fs, 0.7, 3.5), sine(0.1, fs, 60));
    expect(rmsTail(y, fs * 20)).toBeLessThan(0.02);
  });
  it('removes flicker-range noise (10 Hz)', () => {
    const y = filterArray(bandpass(fs, 0.7, 3.5), sine(10, fs, 20));
    expect(rmsTail(y, fs * 5)).toBeLessThan(0.02);
  });
  it('does not ring at start-up on a DC offset', () => {
    const x = new Float64Array(300).fill(120);
    const y = filterArray(bandpass(fs, 0.7, 3.5), x);
    expect(Math.max(...Array.from(y).map(Math.abs))).toBeLessThan(1e-6);
  });
});

describe('detrend', () => {
  it('removes a linear ramp', () => {
    const y = detrend(Array.from({ length: 50 }, (_, i) => 3 + 2 * i));
    expect(Math.max(...Array.from(y).map(Math.abs))).toBeLessThan(1e-9);
  });
});

describe('UniformResampler', () => {
  it('produces samples on an exact grid from jittered input', () => {
    const r = new UniformResampler(30);
    const out: { t: number; v: number }[] = [];
    let t = 0;
    for (let i = 0; i < 300; i++) { t += 1 / 30 + (i % 3 === 0 ? 0.008 : -0.004); out.push(...r.push(t, t * 2)); }
    for (let i = 1; i < out.length; i++) expect(out[i].t - out[i - 1].t).toBeCloseTo(1 / 30, 9);
    // Linear input stays linear after interpolation.
    for (const s of out) expect(s.v).toBeCloseTo(s.t * 2, 9);
  });
  it('restarts the grid after a dropout', () => {
    const r = new UniformResampler(30, 0.5);
    r.push(0, 1); r.push(0.1, 1);
    const after = r.push(2, 5);
    expect(after).toEqual([{ t: 2, v: 5 }]);
  });
});

describe('lowpass4 and highpass4 at 100 Hz, corner 10 Hz', () => {
  const fs = 100, f0 = 10;
  const rms = (x: ArrayLike<number>) => rmsTail(x, 300);
  it('lowpass4 keeps 2 Hz and removes 40 Hz', () => {
    expect(rms(filterArray(lowpass4(fs, f0), sine(2, fs, 10)))).toBeGreaterThan(0.69);
    expect(rms(filterArray(lowpass4(fs, f0), sine(40, fs, 10)))).toBeLessThan(0.01);
  });
  it('highpass4 keeps 40 Hz and removes 2 Hz', () => {
    expect(rms(filterArray(highpass4(fs, f0), sine(40, fs, 10)))).toBeGreaterThan(0.69);
    expect(rms(filterArray(highpass4(fs, f0), sine(2, fs, 10)))).toBeLessThan(0.01);
  });
  it('is about 3 dB down at the corner frequency', () => {
    const r = rms(filterArray(lowpass4(fs, f0), sine(f0, fs, 10)));
    expect(r).toBeGreaterThan(0.45);
    expect(r).toBeLessThan(0.55);
  });
  it('splits seeded white noise: low band and high band each carry a share of the power', () => {
    const rand = mulberry32(11);
    const noise = Float64Array.from({ length: fs * 20 }, () => gaussian(rand));
    const total = rms(noise);
    const low = rms(filterArray(lowpass4(fs, f0), noise));
    const high = rms(filterArray(highpass4(fs, f0), noise));
    expect(low).toBeLessThan(total * 0.6);
    expect(high).toBeGreaterThan(total * 0.75);
    expect(low ** 2 + high ** 2).toBeGreaterThan(total ** 2 * 0.8);
    expect(low ** 2 + high ** 2).toBeLessThan(total ** 2 * 1.2);
  });
});
