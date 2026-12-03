import { describe, expect, it } from 'vitest';
import { fingerCoverage, PpgSynth, PulseEstimator, type QualityLabel } from '@bsk/engine';
import type { Phase } from './coach';
import { classify, coverage, GUIDE, instructionFor, PulseGuide, type CamStats, type GuideInput, type Step } from './guide';

const LIT: CamStats = { r: 214, g: 92, b: 38, lumaStd: 6 };
const ROOM: CamStats = { r: 120, g: 125, b: 118, lumaStd: 40 };
const DARK: CamStats = { r: 30, g: 8, b: 6, lumaStd: 4 };
const PART: CamStats = { r: 214, g: 92, b: 38, lumaStd: 30 };

function inp(o: Partial<GuideInput> = {}): GuideInput {
  return { t: 0, label: 'good', hints: [], cam: LIT, torch: true, phase: 'baseline', ...o };
}
const STEPS: Step[] = ['cover', 'flash', 'lamp', 'still', 'finding', 'lighter', 'warmer', 'almost', 'good'];

describe('coverage', () => {
  it('matches the engine terms', () => {
    const c = coverage(LIT);
    expect(c.redness * c.bright * c.uniform).toBeCloseTo(fingerCoverage(LIT), 10);
  });
});

describe('classify', () => {
  it('a: cover when nothing or only part of the lens is covered', () => {
    expect(classify(inp({ cam: ROOM }))).toBe('cover');
    expect(classify(inp({ cam: PART }))).toBe('cover');
  });
  it('b: dark covered finger needs the flash or a lamp', () => {
    expect(classify(inp({ cam: DARK, torch: true }))).toBe('flash');
    expect(classify(inp({ cam: DARK, torch: false }))).toBe('lamp');
    expect(classify(inp({ cam: DARK, torch: null }))).toBe('lamp');
  });
  it('c: hold still', () => {
    expect(classify(inp({ label: 'poor', hints: ['Hold still'] }))).toBe('still');
  });
  it('d: finding', () => {
    expect(classify(inp({ label: 'searching', hints: ['Reading your pulse'] }))).toBe('finding');
  });
  it('e: good and fair', () => {
    expect(classify(inp({ label: 'good' }))).toBe('good');
    expect(classify(inp({ label: 'fair' }))).toBe('good');
  });
  it('f: faint means press lighter', () => {
    expect(classify(inp({ label: 'poor', hints: ['Signal is faint: press lightly, not hard'] }))).toBe('lighter');
  });
  it('g: otherwise almost', () => {
    expect(classify(inp({ label: 'poor', hints: ['Rhythm unclear: keep holding'] }))).toBe('almost');
    expect(classify(inp({ label: 'poor' }))).toBe('almost');
  });
});

describe('light vs cover', () => {
  it('a: a bright white frame is too much light', () => {
    expect(classify(inp({ cam: { r: 240, g: 240, b: 240, lumaStd: 5 } }))).toBe('light');
  });
  it('b: a dark uncovered frame still says cover', () => {
    expect(classify(inp({ cam: { r: 40, g: 40, b: 40, lumaStd: 30 } }))).toBe('cover');
  });
  it('c: a well-covered red fingertip is not light', () => {
    expect(classify(inp({ cam: { r: 200, g: 40, b: 30, lumaStd: 4 } }))).not.toBe('light');
  });
  it('d: the light instruction has its own short text', () => {
    const i = instructionFor('light', 'baseline');
    expect(i.title).toBe('Too much light');
    expect(i.detail.split(/\s+/).length).toBeLessThanOrEqual(20);
  });
});

describe('instructions', () => {
  it('are short and plain', () => {
    for (const phase of ['baseline', 'paced', 'after', 'done'] as Phase[]) {
      for (const s of STEPS) {
        const i = instructionFor(s, phase);
        expect(i.step).toBe(s);
        expect(i.title.split(/\s+/).length).toBeLessThanOrEqual(4);
        expect(i.detail.split(/\s+/).length).toBeLessThanOrEqual(16);
        expect(`${i.title} ${i.detail}`).not.toMatch(/signal|ppg|quality|label|lens grid/i);
      }
    }
  });
  it('good differs in the after phase', () => {
    expect(instructionFor('good', 'after').title).toBe('Breathe normally');
    expect(instructionFor('good', 'baseline').title).toBe('Good. Keep still.');
  });
});

describe('PulseGuide', () => {
  const poor = (t: number, o: Partial<GuideInput> = {}) => inp({ t, label: 'poor', ...o });

  it('hysteresis: a 0.5 s blip is ignored, 1.5 s changes', () => {
    const g = new PulseGuide();
    let s = g.update(inp({ t: 0 }));
    expect(s.instruction.step).toBe('good');
    for (let t = 0.1; t <= 0.5; t += 0.1) s = g.update(inp({ t, cam: ROOM }));
    expect(s.instruction.step).toBe('good');
    for (let t = 0.6; t <= 2; t += 0.1) s = g.update(inp({ t, label: 'good' }));
    expect(s.instruction.step).toBe('good');
    for (let t = 2.1; t <= 3.6; t += 0.1) s = g.update(inp({ t, cam: ROOM }));
    expect(s.instruction.step).toBe('cover');
  });

  it('e: cover to light waits at least holdS', () => {
    const g = new PulseGuide();
    const WHITE: CamStats = { r: 240, g: 240, b: 240, lumaStd: 5 };
    expect(g.update(inp({ t: 0, cam: ROOM })).instruction.step).toBe('cover');
    let s = g.update(inp({ t: 0.1, cam: WHITE }));
    for (let t = 0.2; t < 0.1 + GUIDE.holdS - 0.05; t += 0.1) s = g.update(inp({ t, cam: WHITE }));
    expect(s.instruction.step).toBe('cover');
    s = g.update(inp({ t: 0.1 + GUIDE.holdS + 0.01, cam: WHITE }));
    expect(s.instruction.step).toBe('light');
  });

  it('shows the first step immediately', () => {
    expect(new PulseGuide().update(inp({ cam: ROOM })).instruction.step).toBe('cover');
  });

  it('lighter becomes warmer after 8 s, and clears when the raw step changes', () => {
    const g = new PulseGuide();
    const faint = ['Signal is faint: press lightly, not hard'];
    let s = g.update(poor(0, { hints: faint }));
    expect(s.instruction.step).toBe('lighter');
    for (let t = 0.1; t < 7.9; t += 0.1) s = g.update(poor(t, { hints: faint }));
    expect(s.instruction.step).toBe('lighter');
    for (let t = 7.9; t <= 8.2; t += 0.1) s = g.update(poor(t, { hints: faint }));
    expect(s.instruction.step).toBe('warmer');
    for (let t = 8.3; t <= 10; t += 0.1) s = g.update(inp({ t }));
    expect(s.instruction.step).toBe('good');
  });

  it('baseline clock pauses on poor and runs on fair', () => {
    const g = new PulseGuide();
    expect(g.update(poor(0)).clockRunning).toBe(false);
    expect(g.update(poor(0.1)).clockRunning).toBe(false);
    const s = g.update(inp({ t: 0.2, label: 'fair' }));
    expect(s.clockRunning).toBe(true);
    expect(s.showNumber).toBe(true);
    expect(s.pausedFor).toBe(0);
    expect(g.update(poor(0.3)).showNumber).toBe(false);
  });

  it('paced clock never pauses', () => {
    const g = new PulseGuide();
    for (let t = 0; t < 60; t += 0.1) expect(g.update(poor(t, { phase: 'paced', cam: ROOM })).clockRunning).toBe(true);
  });

  it('after: resumes after 25 s of pause and stays running', () => {
    const g = new PulseGuide();
    let s = g.update(poor(0, { phase: 'after' }));
    let t = 0;
    while (t < 24.5) { t += 0.1; s = g.update(poor(t, { phase: 'after' })); }
    expect(s.clockRunning).toBe(false);
    while (t < 26) { t += 0.1; s = g.update(poor(t, { phase: 'after' })); }
    expect(s.clockRunning).toBe(true);
    s = g.update(poor(t + 0.1, { phase: 'after' }));
    expect(s.clockRunning).toBe(true);
    expect(s.stuck).toBe(false);
  });

  it('stuck after 30 s paused baseline, clears when good', () => {
    const g = new PulseGuide();
    let s = g.update(poor(0));
    let t = 0;
    while (t < 29.5) { t += 0.1; s = g.update(poor(t)); }
    expect(s.stuck).toBe(false);
    while (t < 31) { t += 0.1; s = g.update(poor(t)); }
    expect(s.stuck).toBe(true);
    s = g.update(inp({ t: t + 0.1 }));
    expect(s.stuck).toBe(false);
    expect(s.clockRunning).toBe(true);
  });

  it('pausedFor resets on a phase change', () => {
    const g = new PulseGuide();
    let s = g.update(poor(0));
    for (let t = 0.1; t <= 5; t += 0.1) s = g.update(poor(t));
    expect(s.pausedFor).toBeGreaterThan(4);
    s = g.update(poor(5.1, { phase: 'after' }));
    expect(s.pausedFor).toBeLessThanOrEqual(0.25);
  });

  it('a 5 s gap adds at most 0.25 s', () => {
    const g = new PulseGuide();
    g.update(poor(0));
    expect(g.update(poor(5)).pausedFor).toBeLessThanOrEqual(0.25);
    expect(g.update(poor(4)).pausedFor).toBeLessThanOrEqual(0.25);
  });

  it('reset forgets everything', () => {
    const g = new PulseGuide();
    g.update(poor(0, { cam: ROOM }));
    g.update(poor(1));
    g.reset();
    const s = g.update(inp({ t: 0 }));
    expect(s.instruction.step).toBe('good');
    expect(s.pausedFor).toBe(0);
  });

  it('exposes tuning constants', () => {
    expect(GUIDE).toEqual({ holdS: 1.2, stuckS: 30, warmerAfterS: 8, afterMaxPauseS: 25 });
  });
});

describe('end to end with the real engine', () => {
  it('a clean synthetic fingertip reads as good with the clock running', () => {
    const synth = new PpgSynth({ seed: 2026, heartRate: () => 72 });
    const est = new PulseEstimator();
    const guide = new PulseGuide();
    let last = null as ReturnType<PulseGuide['update']> | null;
    let label: QualityLabel = 'searching';
    for (let i = 0; i < 15 * 30; i++) {
      const f = synth.frame(i / 30);
      for (const p of est.push({ t: f.t, value: f.g, placement: fingerCoverage(f) })) {
        label = p.label;
        last = guide.update({ t: p.t, label: p.label, hints: p.hints, cam: f, torch: true, phase: 'baseline' });
      }
    }
    expect(label === 'good' || label === 'fair').toBe(true);
    expect(last!.instruction.step).toBe('good');
    expect(last!.clockRunning).toBe(true);
  });
});
