import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import plateUrl from './assets/plate.webp';
import { coverFit, drawInk, PenTrack, PLATE } from './pens';
import { reducedMotion } from './ui';

/** What the two pens write right now (plate units, about -0.5..1.2; null = pen lifted). */
export type HeroSample = (now: number) => { you: number | null; other: number | null };

/** The part of the plate to keep in view: the pens and the paper they write on. */
const FOCUS_WIDE = [450, 170, 1000, 600] as const;
const FOCUS_TALL = [560, 220, 780, 520] as const;

/**
 * The chart recorder hero card. The photo is the instrument; the ink is live.
 * The loop samples every frame and draws every frame (or once a second with
 * reduced motion), and sleeps while the page is hidden.
 */
export function Hero(p: { sample: HeroSample; label: string; class?: string; children?: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sample = useRef(p.sample);
  sample.current = p.sample;

  useEffect(() => {
    const tracks = { you: new PenTrack(), other: new PenTrack() };
    let fitted = { s: 1, ox: 0, oy: 0 }, w = 0, h = 0;
    const ink = { you: '', other: '' };
    const layout = () => {
      const el = box.current, c = canvas.current, im = img.current;
      if (!el || !c || !im) return;
      w = el.clientWidth; h = el.clientHeight;
      fitted = coverFit(w / h > 1.25 ? FOCUS_WIDE : FOCUS_TALL, w, h);
      Object.assign(im.style, { width: `${PLATE.w * fitted.s}px`, height: `${PLATE.h * fitted.s}px`, transform: `translate(${fitted.ox}px, ${fitted.oy}px)` });
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      const css = getComputedStyle(el);
      ink.you = css.getPropertyValue('--pen-you').trim() || '#1b1512';
      ink.other = css.getPropertyValue('--pen-other').trim() || '#17705a';
    };
    const draw = (now: number) => {
      const ctx = canvas.current?.getContext('2d');
      if (!ctx || !w) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w * dpr, h * dpr);
      ctx.setTransform(dpr * fitted.s, 0, 0, dpr * fitted.s, dpr * fitted.ox, dpr * fitted.oy);
      drawInk(ctx, tracks, now, fitted.s, ink);
    };
    layout();
    const ro = new ResizeObserver(() => { layout(); draw(performance.now() / 1000); });
    if (box.current) ro.observe(box.current);

    // Pre-fill a few seconds so the paper is never blank on arrival.
    const t0 = performance.now() / 1000;
    for (let t = t0 - 8; t < t0; t += 1 / 30) { const v = sample.current(t); tracks.you.push(t, v.you); tracks.other.push(t, v.other); }

    const reduced = reducedMotion();
    let raf = 0, lastDraw = 0;
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      const now = ms / 1000;
      const v = sample.current(now);
      tracks.you.push(now, v.you); tracks.other.push(now, v.other);
      tracks.you.trim(now); tracks.other.trim(now);
      if (reduced && now - lastDraw < 1) return;
      lastDraw = now;
      draw(now);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <div class={`hero ${p.class ?? ''}`} ref={box} role="img" aria-label={p.label}>
      <img ref={img} class="hero__plate" src={plateUrl} alt="" width={1600} height={900} decoding="async" />
      <canvas ref={canvas} class="hero__ink" aria-hidden="true" />
      <div class="hero__shade" aria-hidden="true" />
      {p.children}
    </div>
  );
}

/** Legend chips for the two inks. */
export function Legend({ you, other }: { you: string; other: string | null }) {
  return (
    <div class="legend" aria-hidden="true">
      <span><i class="sw sw--you" />{you}</span>
      {other && <span><i class="sw sw--other" />{other}</span>}
    </div>
  );
}
