import { describe, expect, it } from 'vitest';
import { AudioRing, encodeWav, FeatureExtractor, NightSynth, SAMPLE_NIGHT } from '../src';

function featuresDuring(kind: string) {
  const synth = new NightSynth(SAMPLE_NIGHT, { seed: 5 });
  const fx = new FeatureExtractor(8000);
  const seg = synth.truth.find((s) => s.kind === kind)!;
  const out = [];
  while (!synth.done && synth.time < seg.end) {
    const t = synth.time; const f = fx.push(t, synth.next(800));
    if (t >= seg.start + 1 && t < seg.end - 1) out.push(f);
  }
  return out;
}

describe('FeatureExtractor on the synthetic night (fixture)', () => {
  it('snore frames are loud, low and buzzy', () => {
    const f = featuresDuring('snoring');
    const loud = f.filter((x) => x.db > -40);
    expect(loud.length).toBeGreaterThan(f.length * 0.2);
    const avgLow = loud.reduce((s, x) => s + x.lowRatio, 0) / loud.length;
    const avgPer = loud.reduce((s, x) => s + x.periodicity, 0) / loud.length;
    expect(avgLow).toBeGreaterThan(0.5);
    expect(avgPer).toBeGreaterThan(0.4);
  });
  it('pause frames sit at the room-tone floor', () => {
    const f = featuresDuring('pause');
    expect(Math.max(...f.map((x) => x.db))).toBeLessThan(-50);
  });
  it('plain breathing has a higher centroid than snoring', () => {
    const br = featuresDuring('breathing').filter((x) => x.db > -52);
    const sn = featuresDuring('snoring').filter((x) => x.db > -40);
    const c = (a: typeof br) => a.reduce((s, x) => s + x.centroid, 0) / a.length;
    expect(c(br)).toBeGreaterThan(c(sn));
  });
});

describe('AudioRing and WAV', () => {
  it('slices by absolute time and clips to what is buffered', () => {
    const r = new AudioRing(10, 2);
    r.push(Float32Array.from({ length: 30 }, (_, i) => i));
    expect(Array.from(r.slice(2.5, 2.8))).toEqual([25, 26, 27]);
    expect(r.slice(0, 3).length).toBe(20);
  });
  it('writes a valid 16-bit mono header', async () => {
    const blob = encodeWav(new Float32Array(100), 8000);
    const v = new DataView(await blob.arrayBuffer());
    expect(blob.size).toBe(244);
    expect(v.getUint32(24, true)).toBe(8000);
    expect(v.getUint16(34, true)).toBe(16);
  });
});
