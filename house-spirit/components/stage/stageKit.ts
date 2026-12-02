/**
 * Painted-stage kit: a typed port of the art trial's stage.js. Dependency-free.
 * A fixed 1600x900 stage, hand-written tweens on one rAF loop, a 12 fps "stop-motion" ticker for idle life,
 * and the camera maths for landscape letterbox vs a cropped portrait camera.
 */

export const STAGE_W = 1600;
export const STAGE_H = 900;

export const ease = {
  linear: (t: number) => t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t: number) => {
    const c = 1.6;
    return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
  },
};
export type Ease = (t: number) => number;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Tween {
  t: number;
  dur: number;
  step: (e: number) => void;
  ease: Ease;
  done: () => void;
}

/** One loop per stage. Create it in an effect and call `stop()` on unmount. */
export function createLoop() {
  const tweens = new Set<Tween>();
  const tickers = new Set<(t: number, n: number) => void>();
  let last = performance.now();
  let acc = 0;
  let frames12 = 0;
  let raf = 0;
  let running = true;

  const frame = (now: number) => {
    if (!running) return;
    const dt = Math.min(50, now - last);
    last = now;
    for (const tw of tweens) {
      tw.t += dt;
      const p = Math.min(1, tw.t / tw.dur);
      tw.step(tw.ease(p));
      if (p >= 1) {
        tweens.delete(tw);
        tw.done();
      }
    }
    acc += dt;
    if (acc >= 1000 / 12) {
      acc %= 1000 / 12;
      frames12++;
      for (const f of tickers) f(now / 1000, frames12);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return {
    /** Resolves when done. dur 0 applies the end state at once (reduced motion). */
    tween(dur: number, step: (e: number) => void, e: Ease = ease.outCubic): Promise<void> {
      if (dur <= 0) {
        step(1);
        return Promise.resolve();
      }
      return new Promise((done) => tweens.add({ t: 0, dur, step, ease: e, done }));
    },
    /** Called 12 times a second with (seconds, frame count). Returns an unsubscribe function. */
    on12(f: (t: number, n: number) => void) {
      tickers.add(f);
      return () => tickers.delete(f);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      tweens.clear();
      tickers.clear();
    },
  };
}
export type Loop = ReturnType<typeof createLoop>;

export interface Camera {
  /** Stage scale and translate inside the scene box. */
  s: number;
  left: number;
  top: number;
}

/** Hob, the machine and the bottles: the part of the kitchen the camera keeps in frame. */
export const FOCUS = { x: 660, y: 470, w: 760 };

export type Fit = "cover" | "focus" | "width";

/**
 * Cover the scene box with the 1600x900 plate (no letterbox bands), keeping the focus point at (`anchorX`, `anchorY`) of the
 * box. `fit: "focus"` zooms in further so the focal width (Hob, machine, bottles) fills a narrow box, as in
 * the phone band.
 */
export function camera(boxW: number, boxH: number, fit: Fit = "cover", anchorX = 0.5, anchorY = 0.5): Camera {
  let s = Math.max(boxW / STAGE_W, boxH / STAGE_H);
  if (fit === "focus") s = Math.max(s, boxW / FOCUS.w);
  // "width": a tall phone screen. The focal width fills the screen and the whole plate height shows from the top;
  // whatever sits below the plate (the wake card) gets the rest.
  if (fit === "width") {
    s = boxW / FOCUS.w;
    const left = Math.min(0, Math.max(boxW - STAGE_W * s, boxW * anchorX - FOCUS.x * s));
    const top = STAGE_H * s <= boxH ? 0 : Math.min(0, Math.max(boxH - STAGE_H * s, boxH * anchorY - FOCUS.y * s));
    return { s, left, top };
  }
  const left = Math.min(0, Math.max(boxW - STAGE_W * s, boxW * anchorX - FOCUS.x * s));
  const top = Math.min(0, Math.max(boxH - STAGE_H * s, boxH * anchorY - FOCUS.y * s));
  return { s, left, top };
}

/** Respect both the OS setting and the app's own "Movement: Still" choice (html[data-haunt="off"]). */
export function motionLevel(): "full" | "calm" | "off" {
  if (typeof window === "undefined") return "full";
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "off";
  const h = document.documentElement.dataset.haunt;
  return h === "off" ? "off" : h === "calm" ? "calm" : "full";
}
