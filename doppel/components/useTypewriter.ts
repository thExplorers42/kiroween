"use client";
import { useEffect, useRef, useState } from "react";

/** Types `text` out at a human-ish pace. Honours reduced motion (shows it at once). */
export function useTypewriter(text: string | null, opts: { cps?: number; startDelay?: number } = {}) {
  const { cps = 24, startDelay = 0 } = opts;
  const [shown, setShown] = useState("");
  const [done, setDone] = useState(false);
  const raf = useRef<number | null>(null);
  useEffect(() => {
    setShown(""); setDone(false);
    if (!text) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setShown(text); setDone(true); return; }
    let start = 0;
    const step = (now: number) => {
      if (!start) start = now + startDelay;
      const n = Math.max(0, Math.floor(((now - start) / 1000) * cps));
      setShown(text.slice(0, n));
      if (n >= text.length) { setDone(true); return; }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [text, cps, startDelay]);
  return { shown, done };
}
