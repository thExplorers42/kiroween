import { describe, expect, it } from 'vitest';
import { NightSynth, SAMPLE_NIGHT, NightSegment } from '@bsk/engine';
import { NightDetector, PauseEvent, summarise } from './detector';

function runNight(script: NightSegment[] = SAMPLE_NIGHT, seed = 1031) {
  const synth = new NightSynth(script, { seed });
  const clips: number[] = [];
  const det = new NightDetector({ onClip: (c) => clips.push(c.samples.length) });
  while (!synth.done) { const t = synth.time; det.push(t, synth.next(800)); }
  det.finish();
  return { synth, det, clips };
}

describe('NightDetector on the synthetic sample night (fixture)', () => {
  const { synth, det, clips } = runNight();
  const pauses = det.log.filter((e): e is PauseEvent => e.kind === 'pause');
  const truthPauses = synth.truth.filter((s) => s.kind === 'pause');

  it('finds every scripted breathing pause', () => {
    for (const tp of truthPauses) {
      const hit = pauses.find((p) => p.start < tp.end && p.end > tp.start);
      expect(hit, `pause at ${tp.start.toFixed(0)}s`).toBeTruthy();
      expect(Math.abs(hit!.duration - (tp.end - tp.start))).toBeLessThan(6);
    }
  });

  it('does not flag the quiet stretch or the rustles as pauses', () => {
    expect(pauses.length).toBe(truthPauses.length);
  });

  it('counts snores only inside snoring segments', () => {
    const snoring = synth.truth.filter((s) => s.kind === 'snoring' || s.kind === 'gasp');
    const snores = det.log.filter((e) => e.kind === 'snore');
    expect(snores.length).toBeGreaterThan(80);
    const outside = snores.filter((s) => !snoring.some((seg) => s.start >= seg.start - 1 && s.start <= seg.end + 1));
    expect(outside.length).toBeLessThanOrEqual(2);
  });

  it('keeps clips for pauses and a sample of snores', () => {
    expect(clips.length).toBeGreaterThanOrEqual(truthPauses.length + 3);
  });

  it('summarises the night', () => {
    const s = summarise(det.log, synth.duration);
    expect(s.pauses).toBe(truthPauses.length);
    expect(s.snoreMinutes).toBeGreaterThan(5);
    expect(s.longestPause).toBeGreaterThan(20);
  });
});

describe('NightDetector without pauses', () => {
  it('reports no pauses for plain breathing and snoring with a quiet room', () => {
    const { det } = runNight([
      { kind: 'breathing', dur: 120 }, { kind: 'snoring', dur: 120 }, { kind: 'quiet', dur: 30 }, { kind: 'breathing', dur: 60 },
    ], 77);
    expect(det.log.filter((e) => e.kind === 'pause')).toHaveLength(0);
  });
});

describe('NightDetector across random seeds', () => {
  for (const seed of [11, 202, 3003]) {
    it(`finds the 3 scripted pauses and no others (seed ${seed})`, () => {
      const { det } = runNight(SAMPLE_NIGHT, seed);
      expect(det.log.filter((e) => e.kind === 'pause')).toHaveLength(3);
    });
  }
});
