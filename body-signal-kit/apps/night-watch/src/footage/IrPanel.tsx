import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { createIrBuffer, renderIr, type IrBuffer } from './ir';

export interface IrPanelProps {
  /** Called every frame (or once per `version` when static) for the visible energy. */
  energy: () => ArrayLike<number>;
  /** Animate sensor noise at 12 fps. False renders one frame per `version`. */
  live?: boolean;
  /** Bump to re-render a static panel (for example when the playhead moves). */
  version?: number;
  /** Stop all canvas work (dim screen mode). */
  paused?: boolean;
  /** Show the IR illuminator LED ring (only while really recording). */
  leds?: boolean;
  /** Day-mode switch: the footage overexposes to white. */
  dayswitch?: boolean;
  noise?: number;
  width?: number;
  height?: number;
  class?: string;
  /** OSD overlay, layered as HTML above the canvas. */
  children?: ComponentChildren;
}

const FPS_MS = 1000 / 12;

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * An infrared footage frame. The canvas is decorative (aria-hidden): every
 * fact it shows is also in text next to it. Rendering is lazy (only while the
 * panel is on screen and the tab is visible) and runs at 12 fps, like a real
 * IR camera in night mode.
 */
export function IrPanel(p: IrPanelProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const props = useRef(p); props.current = p;
  const kickRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) { cv?.parentElement?.classList.add('ir--static'); return; }
    const W = p.width ?? 320, H = p.height ?? 240;
    cv.width = W; cv.height = H;
    const buf: IrBuffer = createIrBuffer(W, H);
    const img = new ImageData(buf.data as unknown as Uint8ClampedArray<ArrayBuffer>, W, H);
    let seed = 1, visible = false, timer = 0, raf = 0, running = false;
    const paint = () => {
      const q = props.current;
      renderIr(buf, { energy: q.energy(), seed: seed++, noise: q.noise });
      ctx.putImageData(img, 0, 0);
    };
    const animating = () => visible && !document.hidden && !!props.current.live && !props.current.paused && !reducedMotion();
    const loop = () => {
      raf = 0;
      if (!animating()) { running = false; return; }
      paint();
      timer = window.setTimeout(() => { raf = requestAnimationFrame(loop); }, FPS_MS);
    };
    const kick = () => {
      // A running 12 fps loop already picks up new data on its next frame.
      if (running && animating()) return;
      clearTimeout(timer); if (raf) cancelAnimationFrame(raf); raf = 0; running = false;
      if (!visible || props.current.paused) return;
      if (animating()) { running = true; loop(); } else paint();
    };
    const io = new IntersectionObserver((es) => { visible = es.some((e) => e.isIntersecting); kick(); });
    io.observe(cv);
    const onVis = () => kick();
    document.addEventListener('visibilitychange', onVis);
    kickRef.current = kick;
    return () => {
      io.disconnect(); document.removeEventListener('visibilitychange', onVis);
      clearTimeout(timer); if (raf) cancelAnimationFrame(raf);
      kickRef.current = null;
    };
  }, []);

  // Re-render static frames when the data changes; restart the loop when live/paused flips.
  useEffect(() => { kickRef.current?.(); }, [p.version, p.live, p.paused]);

  return (
    <div class={`ir ${p.dayswitch ? 'is-dayswitch' : ''} ${p.class ?? ''}`}>
      <canvas ref={canvas} class="ir__canvas" aria-hidden="true" />
      {p.leds && <div class="ir__leds" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>}
      {p.children}
      <div class="ir__day" aria-hidden="true" />
    </div>
  );
}
