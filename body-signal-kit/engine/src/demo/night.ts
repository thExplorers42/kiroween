import type { AudioBlock, FrameSource } from '../capture/types';
import { Biquad, Cascade } from '../signal/filters';
import { gaussian, mulberry32 } from '../signal/random';

/**
 * Synthetic bedroom audio for the sample-night demo and for tests.
 * Everything is generated from a seeded PRNG, so it is the same on every run
 * and carries no licensing questions. A script of segments describes the night.
 */
export type NightSegment =
  | { kind: 'breathing'; dur: number; loud?: number }
  | { kind: 'snoring'; dur: number; loud?: number }
  | { kind: 'pause'; dur: number }
  | { kind: 'gasp' }
  | { kind: 'rustle'; dur: number }
  | { kind: 'quiet'; dur: number };

/** Ground truth for tests: what the script put where. */
export interface NightTruth { kind: NightSegment['kind']; start: number; end: number }

/** The bundled 18-minute sample night. */
export const SAMPLE_NIGHT: NightSegment[] = [
  { kind: 'breathing', dur: 90 },
  { kind: 'snoring', dur: 180, loud: 0.8 },
  { kind: 'pause', dur: 21 },
  { kind: 'gasp' },
  { kind: 'snoring', dur: 95, loud: 1 },
  { kind: 'pause', dur: 27 },
  { kind: 'gasp' },
  { kind: 'snoring', dur: 60, loud: 1.1 },
  { kind: 'rustle', dur: 3 },
  { kind: 'breathing', dur: 150 },
  { kind: 'quiet', dur: 40 },
  { kind: 'breathing', dur: 60 },
  { kind: 'snoring', dur: 120, loud: 0.9 },
  { kind: 'pause', dur: 14 },
  { kind: 'gasp' },
  { kind: 'snoring', dur: 110, loud: 0.9 },
  { kind: 'rustle', dur: 2 },
  { kind: 'breathing', dur: 130 },
];

export function scriptDuration(script: NightSegment[]): number {
  return script.reduce((s, seg) => s + ('dur' in seg ? seg.dur : 1.2), 0);
}

export class NightSynth {
  readonly sampleRate: number;
  readonly duration: number;
  readonly truth: NightTruth[] = [];
  private rand: () => number;
  private n = 0;
  private segIdx = 0;
  private segStart = 0;
  private breathPhase = 0;
  private breathPeriod = 4.2;
  private glottal = 0;
  private f0 = 105;
  private brown = 0;
  private breathFilter: Cascade;
  private snoreFilter: Cascade;
  private rustleFilter: Cascade;
  private gaspFilter: Cascade;

  constructor(private script: NightSegment[] = SAMPLE_NIGHT, opts: { seed?: number; sampleRate?: number } = {}) {
    this.sampleRate = opts.sampleRate ?? 8000;
    this.rand = mulberry32(opts.seed ?? 1031);
    const fs = this.sampleRate;
    this.breathFilter = new Cascade([Biquad.highpass(fs, 250), Biquad.lowpass(fs, 1600)]);
    this.snoreFilter = new Cascade([Biquad.highpass(fs, 60), Biquad.lowpass(fs, 700), Biquad.lowpass(fs, 900)]);
    this.rustleFilter = new Cascade([Biquad.highpass(fs, 900), Biquad.lowpass(fs, 3600)]);
    this.gaspFilter = new Cascade([Biquad.highpass(fs, 120), Biquad.lowpass(fs, 1800)]);
    this.duration = scriptDuration(script);
    let t = 0;
    for (const seg of script) {
      const d = 'dur' in seg ? seg.dur : 1.2;
      this.truth.push({ kind: seg.kind, start: t, end: t + d });
      t += d;
    }
  }

  get time(): number { return this.n / this.sampleRate; }
  get done(): boolean { return this.segIdx >= this.script.length; }

  /** Generate the next `count` samples (fewer at the end of the script). */
  next(count: number): Float32Array {
    const out = new Float32Array(count);
    const fs = this.sampleRate;
    let i = 0;
    for (; i < count && !this.done; i++, this.n++) {
      const t = this.n / fs;
      const seg = this.script[this.segIdx];
      const segT = t - this.segStart;
      const segDur = 'dur' in seg ? seg.dur : 1.2;
      // Room tone: brown noise around -62 dBFS.
      this.brown = 0.995 * this.brown + 0.02 * gaussian(this.rand);
      let x = this.brown * 0.0035;
      const white = gaussian(this.rand);

      if (seg.kind === 'breathing' || seg.kind === 'snoring') {
        this.breathPhase += 1 / (fs * this.breathPeriod);
        if (this.breathPhase >= 1) {
          this.breathPhase -= 1;
          this.breathPeriod = 3.8 + this.rand() * 1.0;
          this.f0 = 85 + this.rand() * 45;
        }
        const ph = this.breathPhase;
        // Inhale 0-0.38, exhale 0.42-0.8 of the cycle.
        const inhale = ph < 0.38 ? Math.sin((Math.PI * ph) / 0.38) ** 2 : 0;
        const exhale = ph > 0.42 && ph < 0.8 ? Math.sin((Math.PI * (ph - 0.42)) / 0.38) ** 2 : 0;
        const loud = 'loud' in seg && seg.loud ? seg.loud : 1;
        x += this.breathFilter.process(white) * (0.012 * inhale + 0.008 * exhale) * loud;
        if (seg.kind === 'snoring') {
          // Pulse train at f0 with jitter, shaped by low resonances: a buzzy inspiratory snore.
          this.glottal += (this.f0 * (1 + 0.04 * gaussian(this.rand))) / fs;
          let pulse = 0;
          if (this.glottal >= 1) { this.glottal -= 1; pulse = 1; }
          const buzz = this.snoreFilter.process(pulse * 6 + white * 0.25);
          x += buzz * 0.11 * inhale * loud;
        }
      } else if (seg.kind === 'gasp') {
        const env = Math.sin((Math.PI * segT) / segDur) ** 1.5;
        this.glottal += 140 / fs;
        let pulse = 0; if (this.glottal >= 1) { this.glottal -= 1; pulse = 1; }
        x += (this.gaspFilter.process(white) * 0.09 + this.snoreFilter.process(pulse * 6) * 0.12) * env;
        this.breathPhase = 0.1;
      } else if (seg.kind === 'rustle') {
        const env = 0.5 + 0.5 * Math.sin(segT * 9 + Math.sin(segT * 3) * 2);
        x += this.rustleFilter.process(white) * 0.05 * env * Math.min(1, segT * 4, (segDur - segT) * 4);
      }
      // 'pause' and 'quiet' are room tone only.
      out[i] = x;

      if (segT + 1 / fs >= segDur) { this.segIdx++; this.segStart = (this.n + 1) / fs; }
    }
    return i === count ? out : out.subarray(0, i);
  }
}

export interface NightSourceOptions {
  script?: NightSegment[];
  seed?: number;
  /** How many seconds of night per real second. */
  speed?: number;
  blockSize?: number;
  onProgress?: (t: number, duration: number) => void;
  onEnd?: () => void;
}

/** Faster-than-real-time audio source that feeds the sample night through the live pipeline. */
export function syntheticNightSource(opts: NightSourceOptions = {}): FrameSource<AudioBlock> & { synth: NightSynth; setSpeed(s: number): void } {
  const synth = new NightSynth(opts.script ?? SAMPLE_NIGHT, { seed: opts.seed });
  const block = opts.blockSize ?? 800;
  let speed = opts.speed ?? 40;
  let timer: ReturnType<typeof setInterval> | null = null;
  return {
    kind: 'demo',
    synth,
    setSpeed(s: number) { speed = s; },
    async start(push) {
      let last = performance.now();
      let owed = 0;
      timer = setInterval(() => {
        const now = performance.now();
        owed += ((now - last) / 1000) * speed * synth.sampleRate;
        last = now;
        // Bound work per tick so the UI stays responsive.
        let budget = 40;
        while (owed >= block && budget-- > 0 && !synth.done) {
          const t = synth.time;
          push({ t, samples: synth.next(block), sampleRate: synth.sampleRate });
          owed -= block;
        }
        if (budget <= 0) owed = 0;
        opts.onProgress?.(synth.time, synth.duration);
        if (synth.done) { if (timer) clearInterval(timer); timer = null; opts.onEnd?.(); }
      }, 50);
    },
    stop() { if (timer) clearInterval(timer); timer = null; },
  };
}
