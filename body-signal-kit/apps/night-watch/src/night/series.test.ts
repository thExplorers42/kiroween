import { describe, expect, it } from 'vitest';
import { encodeWav } from '@bsk/engine';
import { SpectrumAccumulator, WaveAccumulator, clipVisual, parseWav } from './series';

const SR = 8000;
function sine(freq: number, secs: number, amp = 0.5): Float32Array {
  const x = new Float32Array(secs * SR);
  for (let i = 0; i < x.length; i++) x[i] = amp * Math.sin((2 * Math.PI * freq * i) / SR);
  return x;
}
function noise(n: number, amp: number, seed = 1): Float32Array {
  const x = new Float32Array(n); let s = seed;
  for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; x[i] = amp * (s / 2 ** 31 - 1); }
  return x;
}
const bandOf = (bands: number[], hz: number) => bands.findIndex((e, i) => i < bands.length - 1 && hz >= e && hz < bands[i + 1]);

describe('SpectrumAccumulator', () => {
  it('puts a 500 Hz sine in its band, well above 3000 Hz', () => {
    const a = new SpectrumAccumulator();
    const x = sine(500, 10);
    for (let i = 0; i < x.length; i += 800) a.push(i / SR, x.subarray(i, i + 800));
    const spec = a.toJSON();
    expect(spec.bands).toHaveLength(25);
    const row = spec.db[2];
    const b500 = bandOf(spec.bands, 500), b3000 = bandOf(spec.bands, 3000);
    expect(row.indexOf(Math.max(...row))).toBe(b500);
    expect(row[b500] - row[b3000]).toBeGreaterThan(20);
  });

  it('stays bounded over 3 hours with a power-of-two step', () => {
    const a = new SpectrumAccumulator({ maxColumns: 256 });
    const block = noise(10 * SR, 0.001);
    for (let t = 0; t < 3 * 3600; t += 10) a.push(t, block);
    expect(a.columns).toBeLessThanOrEqual(256);
    const ratio = a.step / 2;
    expect(Number.isInteger(Math.log2(ratio))).toBe(true);
    expect(a.step).toBeGreaterThan(2);
    expect(a.toJSON().db.length).toBe(a.columns);
  });

  it('keeps time alignment after merging', () => {
    const a = new SpectrumAccumulator({ maxColumns: 128 });
    const quiet = noise(10 * SR, 0.001), loud = noise(5 * SR, 0.5, 7);
    for (let t = 0; t < 7200; t += 10) {
      if (t === 3600) { a.push(t, loud); a.push(t + 5, quiet.subarray(0, 5 * SR)); } else a.push(t, quiet);
    }
    const spec = a.toJSON();
    const col = Math.floor(3600 / spec.step);
    const level = (r: number[]) => r.reduce((s, v) => s + v, 0);
    const best = spec.db.reduce((bi, r, i) => (level(r) > level(spec.db[bi]) ? i : bi), 0);
    expect(best).toBe(col);
  });

  it('leaves empty columns across a forward jump', () => {
    const a = new SpectrumAccumulator({ step: 2 });
    const x = sine(500, 4);
    a.push(0, x);
    a.push(20, x);
    const spec = a.toJSON();
    expect(spec.db[0].length).toBe(24);
    expect(spec.db[5]).toEqual([]);
    expect(spec.db[9]).toEqual([]);
    expect(spec.db[10].length).toBe(24);
    expect(JSON.parse(JSON.stringify(spec))).toEqual(spec);
  });

  it('carries frames across blocks and drops partials on a jump', () => {
    const a = new SpectrumAccumulator({ step: 1 });
    a.push(0, new Float32Array(100)); // partial frame
    a.push(10, new Float32Array(100)); // jump: partial dropped, still partial
    expect(a.columns).toBe(0);
    a.push(10.0125, new Float32Array(156)); // completes the second partial
    expect(a.columns).toBe(11);
  });
});

describe('WaveAccumulator', () => {
  it('computes peak and rms on a known signal', () => {
    const w = new WaveAccumulator({ step: 0.25 });
    const x = new Float32Array(SR); // 1 s
    for (let i = 0; i < x.length; i++) x[i] = i < SR / 2 ? 0.5 : -0.25;
    for (let i = 0; i < x.length; i += 800) w.push(i / SR, x.subarray(i, i + 800));
    const j = w.toJSON();
    expect(j.peak).toEqual([0.5, 0.5, 0.25, 0.25]);
    expect(j.rms).toEqual([0.5, 0.5, 0.25, 0.25]);
  });
  it('merges to stay bounded with max peak and weighted rms', () => {
    const w = new WaveAccumulator({ step: 1, maxPoints: 4 });
    for (let s = 0; s < 8; s++) w.push(s, new Float32Array(SR).fill(s === 1 ? 0.8 : 0.2));
    const j = w.toJSON();
    expect(w.step).toBe(2);
    expect(j.peak.length).toBe(4);
    expect(j.peak[0]).toBe(0.8);
    expect(j.peak[1]).toBe(0.2);
    expect(j.rms[0]).toBeCloseTo(Math.sqrt((0.64 + 0.04) / 2), 4);
  });
  it('leaves zeros inside a jump', () => {
    const w = new WaveAccumulator({ step: 1 });
    w.push(0, new Float32Array(SR).fill(0.3));
    w.push(5, new Float32Array(SR).fill(0.3));
    const j = w.toJSON();
    expect(j.peak).toEqual([0.3, 0, 0, 0, 0, 0.3]);
    expect(j.rms[2]).toBe(0);
  });
});

describe('clipVisual', () => {
  it('gives the expected column counts for 30 s', () => {
    const { wave, spec } = clipVisual(noise(30 * SR, 0.2));
    expect(wave.step).toBe(0.02);
    expect(wave.peak.length).toBe(1500);
    expect(spec.step).toBe(0.04);
    expect(spec.bands).toHaveLength(33);
    expect(Math.abs(spec.db.length - 750)).toBeLessThanOrEqual(1);
  });
  it('does not merge at 60 s', () => {
    const { wave, spec } = clipVisual(noise(60 * SR, 0.2));
    expect(wave.step).toBe(0.02);
    expect(spec.step).toBe(0.04);
  });
});

describe('parseWav', () => {
  it('round-trips encodeWav output', async () => {
    const x = sine(300, 1, 0.1);
    const buf = await encodeWav(x, SR).arrayBuffer();
    const { sampleRate, samples } = parseWav(buf);
    expect(sampleRate).toBe(SR);
    expect(samples.length).toBe(x.length);
    let xy = 0, xx = 0, yy = 0;
    for (let i = 0; i < x.length; i++) { xy += x[i] * samples[i]; xx += x[i] * x[i]; yy += samples[i] * samples[i]; }
    expect(xy / Math.sqrt(xx * yy)).toBeGreaterThan(0.99);
  });
  it('rejects garbage', () => {
    expect(() => parseWav(new ArrayBuffer(0))).toThrow();
    expect(() => parseWav(new TextEncoder().encode('hello world, not a wav file at all').buffer as ArrayBuffer)).toThrow(/WAV/);
  });
  it('rejects non-PCM16 and missing data', async () => {
    const buf = await encodeWav(sine(300, 1), SR).arrayBuffer();
    const bad = buf.slice(0); new DataView(bad).setUint16(34, 8, true);
    expect(() => parseWav(bad)).toThrow(/Unsupported/);
    expect(() => parseWav(buf.slice(0, 36))).toThrow(/no data/);
  });
});
