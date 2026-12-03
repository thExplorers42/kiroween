import type { QualityLabel } from '@bsk/engine';
import type { Phase } from './coach';

/**
 * Pulse-quality guidance: picks the single placement instruction to show and
 * decides whether the session clock may run. Pure, no DOM, no timers.
 */
export type Step = 'cover' | 'light' | 'flash' | 'lamp' | 'still' | 'finding' | 'lighter' | 'warmer' | 'almost' | 'good';
export interface CamStats { r: number; g: number; b: number; lumaStd: number }
export interface GuideInput {
  t: number;
  label: QualityLabel;
  hints: string[];
  cam: CamStats;
  /** true = flashlight on, false = this phone cannot turn it on, null = not known yet. */
  torch: boolean | null;
  phase: Phase;
}
export interface Instruction { step: Step; title: string; detail: string }
export interface GuideState {
  instruction: Instruction;
  clockRunning: boolean;
  showNumber: boolean;
  stuck: boolean;
  pausedFor: number;
}

/** holdS: min seconds before the words change. stuckS: offer to go on without the camera. */
export const GUIDE = { holdS: 1.2, stuckS: 30, warmerAfterS: 8, afterMaxPauseS: 25 } as const;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** The same three terms the engine's fingerCoverage multiplies, kept apart so we can tell which one fails. */
export function coverage(cam: CamStats): { redness: number; bright: number; uniform: number } {
  return {
    redness: clamp01((cam.r / Math.max(1, cam.g) - 1.3) / 1.2),
    bright: clamp01((cam.r - 40) / 60),
    uniform: clamp01(1 - (cam.lumaStd - 12) / 25),
  };
}

/** Stateless: what is the most useful thing to tell the user right now? First match wins. */
export function classify(input: GuideInput): Step {
  const { redness, bright, uniform } = coverage(input.cam);
  // Mostly white and very bright: room light leaking past the finger, or a lamp in view.
  const luma = 0.299 * input.cam.r + 0.587 * input.cam.g + 0.114 * input.cam.b;
  if (luma > 200 && redness < 0.5) return 'light';
  if (redness < 0.5 || uniform < 0.4) return 'cover';
  if (bright < 0.5) return input.torch === true ? 'flash' : 'lamp';
  if (input.hints.includes('Hold still')) return 'still';
  if (input.label === 'searching') return 'finding';
  if (input.label === 'good' || input.label === 'fair') return 'good';
  if (input.hints.some((h) => h.includes('faint'))) return 'lighter';
  return 'almost';
}

const TEXT: Record<Exclude<Step, 'good'>, [string, string]> = {
  cover: ['Cover the camera', 'Rest your fingertip over the back camera and the flash. Press lightly.'],
  light: ['Too much light', 'Light is getting past your finger. Cover the lens fully, or turn away from a bright lamp.'],
  flash: ['Cover the flash too', 'Slide your fingertip so it covers the light as well as the camera.'],
  lamp: ['Find a bright lamp', 'Hold your hand toward a lamp so light shines through your fingertip.'],
  still: ['Hold still', 'Rest your hand on something steady. The clock waits for you.'],
  finding: ['Finding your pulse', 'Keep your fingertip just where it is.'],
  lighter: ['Press more lightly', 'Pressing hard squeezes the blood out. Just rest your finger there.'],
  warmer: ['Try a warmer finger', 'Cold fingers give a faint pulse. Rub your hands together, then rest it again.'],
  almost: ['Almost there', 'Keep holding. Your rhythm is getting clearer.'],
};

export function instructionFor(step: Step, phase: Phase): Instruction {
  if (step === 'good') {
    return phase === 'after'
      ? { step, title: 'Breathe normally', detail: 'One last reading of your pulse.' }
      : { step, title: 'Good. Keep still.', detail: 'Reading your pulse.' };
  }
  const [title, detail] = TEXT[step];
  return { step, title, detail };
}

export class PulseGuide {
  private shown: Step | null = null;
  private candidate: Step | null = null;
  private candidateSince = 0;
  private shownSince = 0;
  private lastT: number | null = null;
  private lastPhase: Phase | null = null;
  private pausedFor = 0;
  private afterReleased = false;

  update(input: GuideInput): GuideState {
    const { t, phase } = input;
    // Cap dt so a hidden tab or a stall cannot add a big jump to the pause timer.
    const dt = this.lastT === null ? 0 : Math.min(0.25, Math.max(0, t - this.lastT));
    this.lastT = t;
    if (phase !== this.lastPhase) { this.pausedFor = 0; this.afterReleased = false; this.lastPhase = phase; }

    // Hysteresis: a new step must persist for holdS before the words change.
    const raw = classify(input);
    if (this.shown === null) { this.shown = raw; this.shownSince = t; }
    else if (raw === this.shown) this.candidate = null;
    else {
      if (raw !== this.candidate) { this.candidate = raw; this.candidateSince = t; }
      if (t - this.candidateSince >= GUIDE.holdS) {
        this.shown = raw; this.shownSince = t; this.candidate = null;
      }
    }
    // Pressing lightly did not help for a while: suggest a warmer finger instead.
    const step: Step = this.shown === 'lighter' && t - this.shownSince >= GUIDE.warmerAfterS ? 'warmer' : this.shown;

    // Breathing never stops. Before/after wait for a readable pulse; after gives up waiting.
    const readable = input.label === 'good' || input.label === 'fair';
    if (phase === 'after' && !readable && this.pausedFor >= GUIDE.afterMaxPauseS) this.afterReleased = true;
    const clockRunning = phase === 'paced' || phase === 'done' || readable || (phase === 'after' && this.afterReleased);
    this.pausedFor = clockRunning ? 0 : this.pausedFor + dt;

    return {
      instruction: instructionFor(step, phase),
      clockRunning,
      showNumber: readable,
      stuck: phase === 'baseline' && this.pausedFor >= GUIDE.stuckS,
      pausedFor: this.pausedFor,
    };
  }

  reset(): void {
    this.shown = null; this.candidate = null; this.candidateSince = 0; this.shownSince = 0;
    this.lastT = null; this.lastPhase = null; this.pausedFor = 0; this.afterReleased = false;
  }
}
