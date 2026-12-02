import { gaussian, mulberry32 } from '@bsk/engine';
import type { AudioBlock, FrameSource } from '@bsk/engine';

/** Scripted claps: onset times in seconds and the total length of the recording. */
export interface ClapScript { claps: number[]; duration: number }

export const DEFAULT_CLAP_SCRIPT: ClapScript = {
  claps: [3.04, 5.55, 8.06, 10.52, 13.03], duration: 15,
};

const CLAP_LEN = 160;   // samples
const CLAP_TAU = 40;    // samples
const CLAP_GAIN = 0.35;

/**
 * Seeded synthetic room with hand claps. Brown-noise room tone at about -63 dBFS,
 * plus a 160-sample decaying white-noise transient at each scripted time.
 * Two gaussian draws per sample, in a fixed order, so output does not depend on chunk size.
 */
export class ClapSynth {
  readonly sampleRate = 8000;
  readonly duration: number;
  /** Scripted clap times in seconds. */
  readonly truth: number[];
  private rand: () => number;
  private starts: number[];
  private n = 0;
  private total: number;
  private brown = 0;

  constructor(script: ClapScript = DEFAULT_CLAP_SCRIPT, opts: { seed?: number } = {}) {
    this.rand = mulberry32(opts.seed ?? 2026);
    this.duration = script.duration;
    this.truth = [...script.claps];
    this.starts = script.claps.map((t) => Math.round(t * this.sampleRate));
    this.total = Math.round(script.duration * this.sampleRate);
  }

  get time(): number { return this.n / this.sampleRate; }
  get done(): boolean { return this.n >= this.total; }

  /** Generate the next `count` samples (fewer at the end of the script). */
  next(count: number): Float32Array {
    const len = Math.max(0, Math.min(count, this.total - this.n));
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++, this.n++) {
      const g1 = gaussian(this.rand);
      const g2 = gaussian(this.rand);
      this.brown = 0.995 * this.brown + 0.02 * g1;
      let x = this.brown * 0.0035;
      for (const s of this.starts) {
        const k = this.n - s;
        if (k >= 0 && k < CLAP_LEN) x += g2 * CLAP_GAIN * Math.exp(-k / CLAP_TAU);
      }
      out[i] = x;
    }
    return out;
  }
}

export interface ClapSourceOptions {
  script?: ClapScript;
  seed?: number;
  /** Seconds of audio per real second. Default 1. */
  speed?: number;
  onEnd?: () => void;
}

const BLOCK = 800;

/** Real-time demo source: 800-sample blocks at 8000 Hz through the same push path as the microphone. */
export function clapSource(opts: ClapSourceOptions = {}): FrameSource<AudioBlock> & { synth: ClapSynth } {
  const synth = new ClapSynth(opts.script, { seed: opts.seed });
  const speed = opts.speed ?? 1;
  let timer: ReturnType<typeof setInterval> | null = null;
  const clear = () => { if (timer) clearInterval(timer); timer = null; };
  return {
    kind: 'demo',
    synth,
    async start(push) {
      clear();
      let index = 0;
      let last = performance.now();
      let owed = 0;
      timer = setInterval(() => {
        const now = performance.now();
        owed += ((now - last) / 1000) * speed * synth.sampleRate;
        last = now;
        // Bound work per tick so the UI stays responsive.
        let budget = 40;
        while (owed >= BLOCK && budget > 0 && !synth.done) {
          budget--;
          push({ t: index * 0.1, samples: synth.next(BLOCK), sampleRate: synth.sampleRate });
          index++;
          owed -= BLOCK;
        }
        if (budget === 0) owed = 0;
        if (synth.done) { clear(); opts.onEnd?.(); }
      }, 50);
    },
    stop() { clear(); },
  };
}
