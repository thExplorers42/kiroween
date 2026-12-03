/**
 * The hero: a painted chart recorder (src/assets/plate.webp, 1600 x 900) whose
 * two pens write live ink on a canvas laid over the photo. The pens are
 * painted; the ink is code. Black pen = you, teal pen = the other heart.
 *
 * Geometry is in plate pixels. A trace point written at time t sits
 * (now - t) * SPEED plate px to the left of its pen tip, on a line that follows
 * the paper's perspective (slope) and shrinks a little with distance.
 * Pure helpers are exported for tests; drawing needs a 2D context.
 */

export const PLATE = { w: 1600, h: 900 } as const;

export interface Pen { end: readonly [number, number]; y0: number; slope: number; amp: number }

/** Pen tips measured on the plate (same numbers as the 3 Dec opening). */
export const PENS: { you: Pen; other: Pen } = {
  you: { end: [942, 520], y0: 331, slope: 0.2, amp: 64 },
  other: { end: [893, 620], y0: 422, slope: 0.224, amp: 54 },
};

/** Paper speed, plate px per second. */
export const SPEED = 118;
/** Seconds of ink kept (the visible paper is about 8 s long). */
export const KEEP_S = 9;

/** One pen's ink: values over time, null = pen lifted (no ink). */
export class PenTrack {
  pts: { t: number; v: number | null }[] = [];
  push(t: number, v: number | null): void {
    const last = this.pts[this.pts.length - 1];
    if (last && t <= last.t) return;
    this.pts.push({ t, v: v === null || !Number.isFinite(v) ? null : v });
  }
  trim(now: number): void {
    let i = 0;
    while (i < this.pts.length && this.pts[i].t < now - KEEP_S) i++;
    if (i > 0) this.pts.splice(0, i);
  }
  clear(): void { this.pts = []; }
}

/** Where a value written `age` seconds ago lands on the plate. */
export function penPoint(pen: Pen, age: number, v: number): { x: number; y: number } {
  const x = pen.end[0] - age * SPEED;
  const y = pen.y0 + pen.slope * x - v * pen.amp * (0.78 + 0.22 * x / pen.end[0]);
  return { x, y };
}

/**
 * Cover-fit a focus rectangle of the plate into a vw x vh box (like CSS
 * object-fit: cover around the focus), never showing past the plate's edges.
 * Returns the scale and the plate's offset inside the box, in CSS px.
 */
export function coverFit(focus: readonly [number, number, number, number], vw: number, vh: number): { s: number; ox: number; oy: number } {
  const [fx, fy, fw, fh] = focus;
  const s = Math.max(vw / fw, vh / fh, vw / PLATE.w, vh / PLATE.h);
  const left = vw / 2 - (fx + fw / 2) * s;
  const top = vh / 2 - (fy + fh / 2) * s;
  return {
    s,
    ox: Math.min(0, Math.max(vw - PLATE.w * s, left)),
    oy: Math.min(0, Math.max(vh - PLATE.h * s, top)),
  };
}

export interface HeroInk { you: string; other: string }

/** Draw both tracks. ctx must already map plate px to the canvas (see Hero.tsx (the component)). */
export function drawInk(ctx: CanvasRenderingContext2D, tracks: { you: PenTrack; other: PenTrack }, now: number, scale: number, ink: HeroInk): void {
  ctx.clearRect(0, 0, PLATE.w, PLATE.h);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // about 2.2 CSS px on screen whatever the scale, never thinner than the painted nibs suggest
  const lw = Math.max(2.2, 2.2 / Math.max(0.2, scale));
  stroke(ctx, tracks.other, PENS.other, now, ink.other, lw);
  stroke(ctx, tracks.you, PENS.you, now, ink.you, lw);
}

function stroke(ctx: CanvasRenderingContext2D, track: PenTrack, pen: Pen, now: number, color: string, lw: number): void {
  const pts = track.pts;
  if (pts.length < 2) return;
  // faint bleed under the core line, then the core (matte ink, no glow)
  for (const [alpha, width] of [[0.1, lw * 2.6], [0.92, lw]] as const) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    let open = false;
    for (const p of pts) {
      if (p.v === null) { open = false; continue; }   // pen lifted: leave a gap
      const { x, y } = penPoint(pen, now - p.t, p.v);
      if (x < -40) continue;
      if (open) ctx.lineTo(x, y); else { ctx.moveTo(x, y); open = true; }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
