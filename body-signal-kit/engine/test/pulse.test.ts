import { describe, expect, it } from 'vitest';
import { fingerCoverage, mulberry32, PpgSynth, PulseEstimator, PulseFrame } from '../src';

function run(synth: PpgSynth, seconds: number, est = new PulseEstimator()): PulseFrame[] {
  const out: PulseFrame[] = [];
  for (let i = 0; i < seconds * synth.fps; i++) {
    const t = i / synth.fps + (i % 2 ? 0.003 : -0.002);
    const f = synth.frame(t);
    out.push(...est.push({ t: f.t, value: f.g, placement: fingerCoverage(f) }));
  }
  return out;
}

describe('PulseEstimator on synthetic fingertip PPG (fixture)', () => {
  for (const bpm of [52, 72, 96, 130]) {
    it(`recovers ${bpm} bpm within 3 bpm with good quality`, () => {
      const frames = run(new PpgSynth({ seed: bpm, heartRate: () => bpm }), 30);
      const last = frames[frames.length - 1];
      expect(last.label).toBe('good');
      expect(last.bpm).not.toBeNull();
      expect(Math.abs(last.bpm! - bpm)).toBeLessThanOrEqual(3);
    });
  }

  it('follows a slowing heart (72 to 62 bpm)', () => {
    const frames = run(new PpgSynth({ seed: 3, heartRate: (t) => (t < 20 ? 72 : Math.max(62, 72 - (t - 20) * 0.5)) }), 70);
    const last = frames[frames.length - 1];
    expect(Math.abs(last.bpm! - 62)).toBeLessThanOrEqual(3);
  });

  it('hides the number and says "Hold still" during motion', () => {
    const frames = run(new PpgSynth({ seed: 9, heartRate: () => 70, motion: [[20, 6]] }), 25);
    const during = frames[frames.length - 1];
    expect(during.hints).toContain('Hold still');
    expect(during.label === 'poor' || during.bpm === null || during.quality < 0.5).toBe(true);
  });

  it('reports searching during the first seconds', () => {
    const frames = run(new PpgSynth({ seed: 1 }), 3);
    expect(frames[frames.length - 1].label).toBe('searching');
    expect(frames[frames.length - 1].bpm).toBeNull();
  });

  it('does not report a pulse from an uncovered lens', () => {
    const est = new PulseEstimator(); let last: PulseFrame | undefined;
    const rand = mulberry32(5);
    for (let i = 0; i < 30 * 15; i++) {
      const frames = est.push({ t: i / 30, value: 100 + rand() * 3, placement: fingerCoverage({ r: 120, g: 110, b: 100, lumaStd: 40 }) });
      last = frames[frames.length - 1] ?? last;
    }
    expect(last!.bpm).toBeNull();
    expect(last!.hints[0]).toBe('Cover the lens and light fully');
  });
});
