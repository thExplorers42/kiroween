import { describe, expect, it } from 'vitest';
import { fingerCoverage, PpgSynth, PulseEstimator } from '@bsk/engine';
import { Coach, demoHeartRate, SCRIPT, breathAt, startTempo } from './coach';

describe('Coach on the demo heart (fixture)', () => {
  const synth = new PpgSynth({ seed: 2026, heartRate: demoHeartRate, motion: [[9, 1.6]] });
  const est = new PulseEstimator();
  const coach = new Coach();
  const total = SCRIPT.baseline + SCRIPT.paced + SCRIPT.after + 1;
  let phantomStart: number | null = null;
  for (let i = 0; i < total * 30; i++) {
    const f = synth.frame(i / 30);
    for (const p of est.push({ t: f.t, value: f.g, placement: fingerCoverage(f) })) {
      const s = coach.update(p.t, p);
      if (phantomStart === null && s.phantomBpm !== null) phantomStart = s.phantomBpm;
    }
  }
  const s = coach.state;
  it('measures before and after honestly', () => {
    expect(s.phase).toBe('done');
    expect(Math.abs(s.before!.bpm! - 74)).toBeLessThanOrEqual(3);
    expect(Math.abs(s.after!.bpm! - 66)).toBeLessThanOrEqual(3);
  });
  it('starts the phantom 8 bpm below baseline and lets you catch it', () => {
    expect(phantomStart).toBe(s.before!.bpm! - 8);
    expect(s.timeInStep).toBeGreaterThan(20);
    expect(s.steps).toBeGreaterThanOrEqual(1);
  });
});

describe('breathAt', () => {
  it('runs 4 s in and 6 s out', () => {
    expect(breathAt(0).inhale).toBe(true);
    expect(breathAt(3.9).inhale).toBe(true);
    expect(breathAt(4.1).inhale).toBe(false);
    expect(breathAt(10.1).inhale).toBe(true);
  });
});

describe('startTempo: the other heart starts where you left it', () => {
  it('starts 8 below with no history', () => {
    expect(startTempo(74, null)).toBe(66);
  });
  it('picks up last time\'s tempo when it is 4 to 12 below today', () => {
    expect(startTempo(74, 64)).toBe(64);
    expect(startTempo(74, 63.6)).toBe(64);
  });
  it('clamps a target that is too far or too close', () => {
    expect(startTempo(80, 56)).toBe(68);
    expect(startTempo(64, 70)).toBe(60);
  });
  it('never goes below the floor', () => {
    expect(startTempo(52, 40)).toBe(50);
  });
});
