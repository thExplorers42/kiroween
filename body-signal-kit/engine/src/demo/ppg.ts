import type { CameraFrame, FrameSource } from '../capture/types';
import { gaussian, mulberry32 } from '../signal/random';

export interface PpgSynthOptions {
  seed?: number;
  /** Frame rate of the fake camera. */
  fps?: number;
  /** Heart rate in bpm as a function of time (s). */
  heartRate?: (t: number) => number;
  /** Periods of hand movement that corrupt the signal: [start, duration] in seconds. */
  motion?: [number, number][];
  /** Noise level relative to pulse amplitude. */
  noise?: number;
}

/**
 * Synthetic fingertip PPG, as the camera would see it: red-dominant frame whose
 * green mean dips with every pulse. The waveform has a systolic upstroke, a
 * dicrotic notch, baseline wander, sensor noise, frame-time jitter and
 * optional motion artefacts, so the real pipeline has real work to do.
 */
export class PpgSynth {
  private rand: () => number;
  private phase = 0;
  private lastT = 0;
  private wander = 0;
  readonly fps: number;
  constructor(private opts: PpgSynthOptions = {}) {
    this.rand = mulberry32(opts.seed ?? 7);
    this.fps = opts.fps ?? 30;
  }

  /** Frame at time t (s). Call with increasing t. */
  frame(t: number): CameraFrame {
    const hr = (this.opts.heartRate ?? (() => 72))(t);
    const dt = Math.max(0, t - this.lastT); this.lastT = t;
    // Beat-to-beat jitter so intervals are not perfectly regular.
    this.phase += dt * (hr / 60) * (1 + 0.03 * gaussian(this.rand) * Math.sqrt(dt * 30) * 0.3);
    // Pulse shape in seconds after the beat: systolic peak, then a smaller
    // diastolic wave. Widths are fixed in time, like a real artery.
    const s = (this.phase % 1) * (60 / hr);
    const pulse = Math.exp(-((s - 0.12) ** 2) / (2 * 0.06 ** 2)) + 0.4 * Math.exp(-((s - 0.42) ** 2) / (2 * 0.09 ** 2));
    this.wander += (gaussian(this.rand) * 0.02 - this.wander * 0.01);
    const moving = (this.opts.motion ?? []).some(([s, d]) => t >= s && t < s + d);
    const noise = (this.opts.noise ?? 0.08) * gaussian(this.rand);
    const motionJunk = moving ? 6 * Math.sin(t * 7.3) + 4 * gaussian(this.rand) : 0;
    const g = 92 - 1.6 * pulse + 1.2 * Math.sin(t * 0.21) + this.wander + noise * 1.6 + motionJunk;
    return { t, r: 214 + 0.5 * motionJunk, g, b: 38, lumaStd: moving ? 30 : 6 };
  }
}

/**
 * Fake camera for demo mode: emits ~30 frames per second of synthetic time with
 * jitter. `setSpeed(n)` fast-forwards: synthetic time runs n times faster and
 * every frame still goes through the pipeline.
 */
export function syntheticPulseSource(opts: PpgSynthOptions = {}): FrameSource<CameraFrame> & { setSpeed(n: number): void } {
  let timer: ReturnType<typeof setInterval> | null = null;
  let speed = 1;
  return {
    kind: 'demo',
    setSpeed(n: number) { speed = Math.max(1, n); },
    async start(push) {
      const synth = new PpgSynth(opts);
      let last = performance.now();
      let now = 0;
      let next = 0;
      timer = setInterval(() => {
        const wall = performance.now();
        now += ((wall - last) / 1000) * speed;
        last = wall;
        // Catch up in frame-sized steps so the stream keeps its rate when the tab is busy.
        while (next <= now) {
          push(synth.frame(next + (Math.random() - 0.5) * 0.004));
          next += 1 / synth.fps;
        }
      }, 1000 / 60);
    },
    stop() { if (timer) clearInterval(timer); timer = null; },
  };
}
