/**
 * Canvas renderer for the two heart traces. Runs on requestAnimationFrame and
 * reads the latest data from a mutable store, so Preact only re-renders text.
 */
export interface TraceData {
  /** Your band-passed pulse wave samples [t, value] (session seconds, ~-1.5..1.5). */
  wave: [number, number][];
  /** Phantom beat times in session seconds. */
  phantomBeats: number[];
  phantomBpm: number | null;
  /** Latest session time. */
  now: number;
  inStep: boolean;
}

const SPAN = 6; // seconds visible

/** Phantom pulse shape: same physiology as the demo heart, a systolic peak and a softer second wave. */
function pulse(s: number): number {
  if (s < 0) return 0;
  return Math.exp(-((s - 0.12) ** 2) / (2 * 0.06 ** 2)) + 0.4 * Math.exp(-((s - 0.42) ** 2) / (2 * 0.09 ** 2));
}

export function drawTraces(canvas: HTMLCanvasElement, d: TraceData, reduced: boolean): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const css = getComputedStyle(canvas);
  const you = css.getPropertyValue('--you').trim() || '#ff5a4e';
  const ghost = css.getPropertyValue('--ghost').trim() || '#b9d6d2';
  const grid = css.getPropertyValue('--grid').trim() || 'rgba(255,255,255,.06)';

  // Faint time grid, one line per second, scrolling with time.
  ctx.strokeStyle = grid; ctx.lineWidth = 1;
  const t0 = d.now - SPAN;
  for (let s = Math.ceil(t0); s <= d.now; s++) {
    const x = ((s - t0) / SPAN) * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }

  const ghostMid = h * 0.5, youMid = h * 0.5;
  const amp = h * 0.28;

  // Phantom trace.
  if (d.phantomBpm !== null && d.phantomBeats.length) {
    ctx.save();
    ctx.strokeStyle = ghost; ctx.lineWidth = 2;
    ctx.globalAlpha = d.inStep ? 0.95 : 0.6;
    if (!reduced) { ctx.shadowColor = ghost; ctx.shadowBlur = d.inStep ? 14 : 6; }
    ctx.beginPath();
    const beats = d.phantomBeats;
    const step = SPAN / w;
    for (let x = 0; x <= w; x += 2) {
      const t = t0 + x * step;
      let v = 0;
      for (let i = beats.length - 1; i >= 0; i--) {
        const s = t - beats[i];
        if (s >= 0) { v = pulse(s); break; }
      }
      const y = ghostMid - (v - 0.35) * amp * 1.1;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Your trace.
  if (d.wave.length > 1) {
    ctx.save();
    ctx.strokeStyle = you; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    if (!reduced) { ctx.shadowColor = you; ctx.shadowBlur = 10; }
    ctx.beginPath();
    let started = false;
    for (const [t, v] of d.wave) {
      if (t < t0) continue;
      const x = ((t - t0) / SPAN) * w;
      const y = youMid - v * amp;
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // Write head.
    const last = d.wave[d.wave.length - 1];
    ctx.fillStyle = you;
    ctx.beginPath(); ctx.arc(((last[0] - t0) / SPAN) * w, youMid - last[1] * amp, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

/** A lone phantom trace for the intro screen, beating at a fixed rate. */
export function drawIntroGhost(canvas: HTMLCanvasElement, now: number, bpm: number): void {
  const period = 60 / bpm;
  const beats: number[] = [];
  for (let b = Math.floor((now - SPAN - 2) / period); b * period <= now; b++) beats.push(b * period);
  drawTraces(canvas, { wave: [], phantomBeats: beats, phantomBpm: bpm, now, inStep: false }, false);
}
