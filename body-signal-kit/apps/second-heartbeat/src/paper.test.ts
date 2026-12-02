import { describe, expect, it } from 'vitest';
import { bandsAhead, breathSpeed, contactOf, dialPosition, ExcerptBuffer, PAPER, separationFor, speedFactor, Tape } from './paper';

describe('paper speed is the breathing guide', () => {
  it('holds a fast plateau for the whole in-breath and a slow one for the out-breath', () => {
    // design-system.md rule: a plateau per phase, never a sine pulse
    for (const t of [10.7, 11.5, 12.5, 13.9]) expect(breathSpeed(t)).toBeCloseTo(PAPER.inhale, 5);
    for (const t of [14.7, 16, 18, 19.9]) expect(breathSpeed(t)).toBeCloseTo(PAPER.exhale, 5);
    expect(dialPosition(breathSpeed(13.9))).toBe(1);
    expect(dialPosition(breathSpeed(19.9))).toBe(0);
  });
  it('ramps between the two over 0.6 s', () => {
    const mid = breathSpeed(10.3);
    expect(mid).toBeGreaterThan(PAPER.exhale);
    expect(mid).toBeLessThan(PAPER.inhale);
  });
  it('runs at rest speed outside the paced phase and eases back after it', () => {
    expect(speedFactor('baseline', -5)).toBe(1);
    expect(speedFactor('after', 120)).toBeCloseTo(PAPER.exhale, 3);
    expect(speedFactor('after', 125)).toBe(1);
  });
});

describe('tape', () => {
  it('stores ink in paper millimetres, so fast paper spreads it out', () => {
    const tape = new Tape();
    tape.advance(1, 1); tape.writeYou(0.5, 1);
    tape.advance(1, PAPER.inhale); tape.writeYou(0.5, 1);
    expect(tape.you[0].p).toBeCloseTo(PAPER.mmPerS);
    expect(tape.you[1].p - tape.you[0].p).toBeCloseTo(PAPER.mmPerS * PAPER.inhale);
  });
  it('maps signal quality to pen contact', () => {
    expect(contactOf('good')).toBe(1);
    expect(contactOf('fair')).toBe(0.5);
    expect(contactOf('poor')).toBe(0);
    expect(contactOf('searching')).toBe(0);
  });
  it('brings pen 2 onto pen 1 within the sync window', () => {
    expect(separationFor(2)).toBe(0);
    expect(separationFor(-3)).toBeLessThan(0.1);
    expect(separationFor(10)).toBe(1);
  });
});

describe('pre-printed breath bands', () => {
  it('alternates IN and OUT ahead of the pen, IN bands longer per second than OUT', () => {
    const bands = bandsAhead(0, 0, 20);
    expect(bands[0].inhale).toBe(true);
    expect(bands[1].inhale).toBe(false);
    const inMm = bands[0].to - bands[0].from, outMm = bands[1].to - bands[1].from;
    expect(inMm / 4).toBeGreaterThan(outMm / 6);
  });
});

describe('excerpt buffer', () => {
  it('keeps 4 s, rounds, and refuses to print mostly-lifted signal', () => {
    const b = new ExcerptBuffer(30);
    for (let i = 0; i < 200; i++) b.push(i % 2 ? 0.12345 : null);
    expect(b.take().length).toBe(120);
    expect(b.take()[1]).toBe(0.12);
    const empty = new ExcerptBuffer(30);
    for (let i = 0; i < 120; i++) empty.push(i < 10 ? 1 : null);
    expect(empty.take()).toEqual([]);
  });
});
