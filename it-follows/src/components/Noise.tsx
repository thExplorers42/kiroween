import { useEffect, useRef } from 'react';

/** Animated tape noise. Low resolution, scaled up, so it is cheap. */
export function Noise({ opacity = 0.18, still = false }: { opacity?: number; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    c.width = 160;
    c.height = 120;
    const img = ctx.createImageData(160, 120);
    let raf = 0;
    let f = 0;
    const paint = () => {
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    };
    const reduce = still || matchMedia('(prefers-reduced-motion: reduce)').matches;
    paint();
    if (reduce) return;
    const loop = () => {
      if (++f % 2 === 0) paint();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [still]);
  return <canvas ref={ref} className="noise" style={{ opacity }} aria-hidden="true" />;
}
