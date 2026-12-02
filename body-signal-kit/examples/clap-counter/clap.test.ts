import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Biquad, FeatureExtractor, NightSynth, SAMPLE_NIGHT, SessionRecorder, gaussian, mulberry32, startSession } from '@bsk/engine';
import type { AudioBlock, FrameSource } from '@bsk/engine';
import { ClapSynth, DEFAULT_CLAP_SCRIPT, clapSource } from './clap-source';
import type { ClapScript } from './clap-source';
import { clapApp } from './main';
import type { ClapOut } from './main';

// ---- helpers (reused by later describe blocks) ----

export const NO_CLAPS: ClapScript = { claps: [], duration: 15 };
export const ONE_SECOND: ClapScript = { claps: [0.3], duration: 1 };

/** Read a whole synth in chunks of `chunk` samples and join them. */
export function drain(synth: ClapSynth, chunk: number): Float32Array {
  const parts: Float32Array[] = [];
  let total = 0;
  while (!synth.done) {
    const p = synth.next(chunk);
    parts.push(p);
    total += p.length;
  }
  const out = new Float32Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Bit-for-bit equality, reported as the first index that differs (or -1). */
export function firstDifference(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return Math.min(a.length, b.length);
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i;
  return -1;
}

/** Cut a sample stream into 800-sample AudioBlocks, t = index * 0.1. A short tail is dropped. */
export function toBlocks(samples: Float32Array): AudioBlock[] {
  const blocks: AudioBlock[] = [];
  for (let i = 0; i + 800 <= samples.length; i += 800) {
    blocks.push({ t: (i / 800) * 0.1, samples: samples.slice(i, i + 800), sampleRate: 8000 });
  }
  return blocks;
}

/** Run blocks through clapApp.pipeline with a stub context, then finish. */
export function runPipeline(blocks: AudioBlock[]) {
  const recorder = new SessionRecorder<{ claps: number }>('test', 'clap-counter', 'demo');
  const outputs: ClapOut[] = [];
  const pipe = clapApp.pipeline({ mode: 'demo', recorder, emit: (o) => outputs.push(o) }, undefined);
  for (const b of blocks) pipe.push(b);
  void pipe.finish?.();
  return { outputs, recorder, count: recorder.summary.claps, times: outputs.map((o) => o.t) };
}

/** Synthesize a script with a seed and run it through the pipeline. */
export function runScript(script: ClapScript, seed = 2026) {
  return runPipeline(toBlocks(drain(new ClapSynth(script, { seed }), 800)));
}

describe('clap counting', () => {
  it('counts five scripted claps, each within 0.2 s of truth, in order', () => {
    const truth = new ClapSynth(DEFAULT_CLAP_SCRIPT, { seed: 2026 }).truth;
    const { count, times } = runScript(DEFAULT_CLAP_SCRIPT, 2026);
    expect(count).toBe(5);
    expect(times.length).toBe(5);
    times.forEach((t, i) => expect(Math.abs(t - truth[i])).toBeLessThanOrEqual(0.2));
    for (let i = 1; i < times.length; i++) expect(times[i]).toBeGreaterThan(times[i - 1]);
  });

  it('counts zero claps in 270 s of breathing and snoring', () => {
    const synth = new NightSynth(SAMPLE_NIGHT.slice(0, 2));
    const parts: Float32Array[] = [];
    while (!synth.done) parts.push(synth.next(800));
    const samples = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { samples.set(p, at); at += p.length; }
    const blocks = toBlocks(samples);

    // Guard against a vacuous pass: the input really is the 270 s segment.
    // (NightSynth's end test is floating point and may emit one extra sample.)
    expect(Math.abs(samples.length - 270 * 8000)).toBeLessThanOrEqual(1);
    expect(blocks.length).toBe(2700);

    const { count, outputs } = runPipeline(blocks);
    expect(outputs.map((o) => o.t)).toEqual([]);
    expect(count).toBe(0);
  });

  const { tone, toneRms } = roomTone();
  const target = toneRms * Math.pow(10, 25 / 20);

  it('counts zero claps for a script with no claps', () => {
    expect(runScript(NO_CLAPS).count).toBe(0);
  });

  it('counts zero for a 300 ms broadband burst 25 dB above room tone', () => {
    const b = burst(2400, target);
    expect(dB(rms(b) / toneRms)).toBeGreaterThanOrEqual(15);
    // Not vacuous: the same loudness as a 20 ms broadband burst is counted.
    expect(runWithBurst(tone, burst(160, target), 5).count).toBe(1);
    expect(runWithBurst(tone, b, 5).count).toBe(0);
  });

  it('counts zero for a 20 ms burst low-passed under 700 Hz, 25 dB above room tone', () => {
    const b = burst(160, target, 600);
    expect(dB(rms(b) / toneRms)).toBeGreaterThanOrEqual(15);
    // Not vacuous: the same loudness and length, broadband, is counted.
    expect(runWithBurst(tone, burst(160, target), 5).count).toBe(1);
    expect(runWithBurst(tone, b, 5).count).toBe(0);
  });

  it.each([0, 10, 20, 30, 40, 50, 60, 70, 80, 90])(
    'counts exactly one clap at offset %i ms within a hop',
    (offsetMs) => {
      const at = 5 + offsetMs / 1000;
      const { count, times } = runScript({ claps: [at], duration: 15 });
      expect({ offsetMs, count, times }).toMatchObject({ offsetMs, count: 1 });
      expect(times.length, `offset ${offsetMs} ms`).toBe(1);
    },
  );

  it('does not count a clap at 1 s, inside the 2 s warm-up', () => {
    const { count, outputs } = runScript({ claps: [1], duration: 15 });
    expect(outputs).toEqual([]);
    expect(count).toBe(0);
  });

  it('adds no clap and throws no error for a block of zeros or a block of NaN', () => {
    const tone = drain(new ClapSynth(NO_CLAPS, { seed: 2026 }), 800);
    const zeros = tone.slice();
    zeros.fill(0, 8 * 8000, 8 * 8000 + 800);
    const nan = tone.slice();
    nan.fill(NaN, 11 * 8000, 11 * 8000 + 800);
    expect(runPipeline(toBlocks(zeros)).count).toBe(0);
    expect(runPipeline(toBlocks(nan)).count).toBe(0);
    // Both in one run.
    const both = zeros.slice();
    both.fill(NaN, 11 * 8000, 11 * 8000 + 800);
    expect(() => runPipeline(toBlocks(both))).not.toThrow();
    expect(runPipeline(toBlocks(both)).count).toBe(0);
  });

  it('counts a clap that straddles a hop edge when its first hop has a centroid at or below 1500 Hz', () => {
    // The clap starts 20 samples before the end of the block at t = 5.0, so that block's
    // 1024-sample window holds only the very start of the transient (Hann-weighted down).
    // The next block carries the rest. Measured below: first hop 592 Hz, second hop 1824 Hz.
    const at = (5 * 8000 + 780) / 8000;
    const script = { claps: [at], duration: 15 };
    const fx = new FeatureExtractor(8000, 1024);
    const hops = toBlocks(drain(new ClapSynth(script, { seed: 2026 }), 800)).map((b) => ({ t: b.t, f: fx.push(b.t, b.samples) }));
    const first = hops.find((h) => Math.abs(h.t - 5.0) < 1e-9)!.f;
    const second = hops.find((h) => Math.abs(h.t - 5.1) < 1e-9)!.f;
    expect(first.centroid).toBeLessThanOrEqual(1500);
    expect(second.centroid).toBeGreaterThan(1500);
    const { count, times } = runPipeline(toBlocks(drain(new ClapSynth(script, { seed: 2026 }), 800)));
    expect(count).toBe(1);
    expect(times.length).toBe(1);
  });
});


// ---- negative fixtures ----

const rms = (x: Float32Array | number[]): number => {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
};
const dB = (ratio: number): number => 20 * Math.log10(ratio);

/** Zero-clap room tone of 15 s, plus its measured RMS. */
function roomTone(seed = 2026) {
  const tone = drain(new ClapSynth(NO_CLAPS, { seed }), 800);
  return { tone, toneRms: rms(tone) };
}

/** Gaussian noise of `n` samples, optionally low-passed (two 600 Hz sections), scaled to exactly `targetRms`. */
function burst(n: number, targetRms: number, lowpassHz?: number, seed = 7): Float32Array {
  const rand = mulberry32(seed);
  const pre = 800; // pre-roll so filter start-up is discarded
  const raw = new Float32Array(pre + n);
  for (let i = 0; i < raw.length; i++) raw[i] = gaussian(rand);
  if (lowpassHz) {
    const f1 = Biquad.lowpass(8000, lowpassHz), f2 = Biquad.lowpass(8000, lowpassHz);
    for (let i = 0; i < raw.length; i++) raw[i] = f2.process(f1.process(raw[i]));
  }
  const out = raw.slice(pre);
  const g = targetRms / rms(out);
  for (let i = 0; i < n; i++) out[i] *= g;
  return out;
}

/** Add a burst to the room tone at time `at` seconds and run the pipeline. */
function runWithBurst(tone: Float32Array, b: Float32Array, at: number) {
  const x = tone.slice();
  const s = Math.round(at * 8000);
  for (let i = 0; i < b.length; i++) x[s + i] += b[i];
  return runPipeline(toBlocks(x));
}

describe('clap source', () => {
  describe('ClapSynth', () => {
    it('gives equal 15 s of samples for the same seed', () => {
      const a = drain(new ClapSynth(DEFAULT_CLAP_SCRIPT, { seed: 2026 }), 800);
      const b = drain(new ClapSynth(DEFAULT_CLAP_SCRIPT, { seed: 2026 }), 800);
      expect(a.length).toBe(15 * 8000);
      expect(firstDifference(a, b)).toBe(-1);
    });

    it('gives a different room tone for a different seed', () => {
      const a = drain(new ClapSynth(NO_CLAPS, { seed: 1 }), 800);
      const b = drain(new ClapSynth(NO_CLAPS, { seed: 2 }), 800);
      let differing = 0;
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) differing++;
      expect(differing / a.length).toBeGreaterThan(0.99);
    });

    it('gives the same samples whether read in 800 or 137 sample chunks', () => {
      const a = drain(new ClapSynth(DEFAULT_CLAP_SCRIPT), 800);
      const b = drain(new ClapSynth(DEFAULT_CLAP_SCRIPT), 137);
      expect(b.length).toBe(a.length);
      expect(firstDifference(a, b)).toBe(-1);
    });

    it('reports done after the scripted duration and then returns nothing', () => {
      const s = new ClapSynth(ONE_SECOND);
      expect(s.done).toBe(false);
      expect(drain(s, 800).length).toBe(8000);
      expect(s.done).toBe(true);
      expect(s.next(800).length).toBe(0);
    });
  });

  describe('clapSource', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('emits 800-sample blocks at 8000 Hz with t at 0.1 s steps', async () => {
      const blocks: AudioBlock[] = [];
      const src = clapSource({ script: ONE_SECOND });
      expect(src.kind).toBe('demo');
      await src.start((b) => blocks.push(b));
      vi.advanceTimersByTime(1100);
      src.stop();
      expect(blocks.length).toBe(10);
      blocks.forEach((b, i) => {
        expect(b.samples).toBeInstanceOf(Float32Array);
        expect(b.samples.length).toBe(800);
        expect(b.sampleRate).toBe(8000);
        expect(b.t).toBeCloseTo(i * 0.1, 9);
      });
    });

    it('calls onEnd once when the script finishes, and sends no more blocks', async () => {
      const onEnd = vi.fn();
      let count = 0;
      const src = clapSource({ script: ONE_SECOND, onEnd });
      await src.start(() => { count++; });
      vi.advanceTimersByTime(500);
      expect(onEnd).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1500);
      expect(onEnd).toHaveBeenCalledTimes(1);
      expect(count).toBe(10);
    });

    it('stop() halts blocks and onEnd', async () => {
      const onEnd = vi.fn();
      let count = 0;
      const src = clapSource({ script: ONE_SECOND, onEnd });
      await src.start(() => { count++; });
      vi.advanceTimersByTime(300);
      src.stop();
      const seen = count;
      expect(seen).toBeGreaterThan(0);
      expect(seen).toBeLessThan(10);
      vi.advanceTimersByTime(3000);
      expect(count).toBe(seen);
      expect(onEnd).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});

describe('clap session', () => {
  /** Test-only copy of clapApp whose demo pushes every block synchronously inside start(). */
  const syncApp = (blocks: AudioBlock[]) => ({
    ...clapApp,
    demo: (): FrameSource<AudioBlock> => ({
      kind: 'demo',
      async start(push) { for (const b of blocks) push(b); },
      stop() {},
    }),
  });

  it('counts five claps through startSession, and matches the direct pipeline run', async () => {
    const blocks = toBlocks(drain(new ClapSynth(DEFAULT_CLAP_SCRIPT, { seed: 2026 }), 800));
    const outputs: ClapOut[] = [];
    const session = await startSession(syncApp(blocks), 'demo', undefined, { onOutput: (o) => outputs.push(o) });
    const record = await session.stop();

    expect(outputs[outputs.length - 1].claps).toBe(5);
    expect(outputs).toEqual(runPipeline(blocks).outputs);
    expect(record.events.filter((e) => e.kind === 'clap')).toHaveLength(5);
    expect(record.events).toHaveLength(5);
    expect(record.summary.claps).toBe(5);
  });

  it('counts a clap still open when the session stops', async () => {
    // Clap at 14.95 s lies in the last hop (14.9 to 15.0 s). No quiet hop follows it,
    // so only finish() on stop can close and count it.
    const script = { claps: [...DEFAULT_CLAP_SCRIPT.claps, 14.95], duration: 15 };
    const blocks = toBlocks(drain(new ClapSynth(script, { seed: 2026 }), 800));
    const outputs: ClapOut[] = [];
    const session = await startSession(syncApp(blocks), 'demo', undefined, { onOutput: (o) => outputs.push(o) });
    expect(outputs).toHaveLength(5); // not yet flushed
    const record = await session.stop();

    expect(outputs).toHaveLength(6);
    expect(outputs[5].claps).toBe(6);
    expect(Math.abs(outputs[5].t - 14.95)).toBeLessThanOrEqual(0.2);
    expect(record.events.filter((e) => e.kind === 'clap')).toHaveLength(6);
    expect(record.summary.claps).toBe(6);
  });
});
