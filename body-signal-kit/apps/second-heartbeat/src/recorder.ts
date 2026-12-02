/**
 * The chart recorder, drawn on a canvas. Material laws live in
 * .kiro/steering/design-system.md: the grid is printed on the paper, ink is
 * stored in paper millimetres, ink density follows pen speed, a lifted pen
 * leaves no ink. The caller owns the requestAnimationFrame loop.
 */
import { PAPER, type Contact, type Tape } from './paper';

export interface Palette {
  paper: string; margin: string; gridMinor: string; gridMajor: string;
  you: string; other: string; stamp: string; bezel: string; mono: string;
}

export function readPalette(el: Element): Palette {
  const css = getComputedStyle(el);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    paper: v('--paper', '#fbf4ea'), margin: v('--paper-margin', '#efe4d4'),
    gridMinor: v('--grid-minor', 'rgba(231,161,143,.38)'), gridMajor: v('--grid-major', 'rgba(214,110,90,.55)'),
    you: v('--ink-you', '#1c2541'), other: v('--ink-other', '#1e6e5f'), stamp: v('--stamp', '#6d2b20'),
    bezel: v('--bezel', '#2a2723'), mono: v('--mono', 'monospace'),
  };
}

export interface RecorderView {
  tape: Tape;
  /** Paper position to draw at (mm). Lags the newest ink by up to one sample so scrolling is smooth. */
  view: number;
  /** Draw the pen rail and styluses. */
  pens: boolean;
  /** Pen 1's current contact; 0 draws the stylus raised. */
  contact: Contact;
  /** Pre-printed breath bands on the paper ahead of the pen, or null outside the paced phase. */
  bands: { from: number; to: number; inhale: boolean }[] | null;
  /** A big printed stamp across the paper (error and empty states). */
  banner?: string;
}

const MARGIN_TOP = 22, MARGIN_BOTTOM = 16;

let fibreTile: HTMLCanvasElement | null = null;
/** Faint paper fibres, generated once and tiled; they scroll with the paper. */
function fibres(): HTMLCanvasElement {
  if (fibreTile) return fibreTile;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d')!;
  const img = x.createImageData(256, 256); let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < img.data.length; i += 4) { img.data[i] = img.data[i + 1] = img.data[i + 2] = 120; img.data[i + 3] = rnd() * 16; }
  x.putImageData(img, 0, 0);
  for (let i = 0; i < 70; i++) {
    const a = rnd(), px = rnd() * 256, py = rnd() * 256;
    x.strokeStyle = `rgba(110,95,80,${0.04 + a * 0.05})`; x.lineWidth = 0.6;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 8, py + 3, px + 6 + 16 * a, py + 6 * a); x.stroke();
  }
  return (fibreTile = c);
}

function fit(canvas: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

interface Pt { x: number; y: number; c: Contact }

/**
 * Ink with bleed and speed-dependent density. Segments are bucketed into four
 * density levels so a frame costs a handful of strokes, not hundreds.
 */
export function ink(ctx: CanvasRenderingContext2D, pts: Pt[], color: string, base: number, alpha = 1): void {
  if (pts.length < 2 || alpha <= 0.01) return;
  const buckets: Path2D[] = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const used = [false, false, false, false];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a.c === 0 || b.c === 0) continue;               // pen lifted: no ink
    if (b.c < 1 && i % 3 === 0) continue;               // light contact: the pen skips
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    let dens = Math.max(0.38, Math.min(1, 1.2 - d / 16));
    if (b.c < 1) dens *= 0.55;
    const k = Math.min(3, Math.floor(dens * 4));
    buckets[k].moveTo(a.x, a.y); buckets[k].lineTo(b.x, b.y); used[k] = true;
  }
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = color;
  for (let k = 0; k < 4; k++) {
    if (!used[k]) continue;
    const dens = (k + 0.5) / 4;
    ctx.globalAlpha = 0.07 * dens * alpha; ctx.lineWidth = base * 3; ctx.stroke(buckets[k]);   // bleed
    ctx.globalAlpha = (0.45 + 0.5 * dens) * alpha; ctx.lineWidth = base * (0.65 + 0.5 * dens); ctx.stroke(buckets[k]);
  }
  ctx.restore();
}

/** The pen write head sits this far from the right edge of the window. */
export function headX(w: number, pens: boolean): number { return w - (pens ? 72 : 26); }

export function drawRecorder(canvas: HTMLCanvasElement, v: RecorderView, pal: Palette): void {
  const { ctx, w, h } = fit(canvas);
  if (!ctx || !w || !h) return;
  const K = PAPER.pxPerMm, head = headX(w, v.pens), now = v.view;
  const X = (p: number) => head - (now - p) * K;
  const top = MARGIN_TOP, bot = h - MARGIN_BOTTOM;

  // Paper and fibres (the fibres move with the paper).
  ctx.fillStyle = pal.paper; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(-((now * K) % 256), 0);
  const pattern = ctx.createPattern(fibres(), 'repeat');
  if (pattern) { ctx.fillStyle = pattern; ctx.fillRect(0, 0, w + 256, h); }
  ctx.restore();

  // Pre-printed breath bands on the unwritten paper ahead of the pen.
  if (v.bands) {
    ctx.font = `500 9px ${pal.mono}`;
    for (const b of v.bands) {
      const x0 = Math.max(head, X(b.from)), x1 = Math.min(w, X(b.to));
      if (x1 <= x0) continue;
      ctx.save();
      ctx.fillStyle = pal.other;
      ctx.globalAlpha = b.inhale ? 0.16 : 0.05;
      ctx.fillRect(x0, top, x1 - x0, bot - top);
      if (!b.inhale) {
        // out-breath band: sparse diagonal hatch so it reads even when it is all you see
        ctx.globalAlpha = 0.18; ctx.strokeStyle = pal.other; ctx.lineWidth = 0.6;
        ctx.save(); ctx.beginPath(); ctx.rect(x0, top, x1 - x0, bot - top); ctx.clip();
        ctx.beginPath();
        for (let x = X(b.from) - (bot - top); x < x1; x += 9) { ctx.moveTo(x, bot); ctx.lineTo(x + (bot - top), top); }
        ctx.stroke(); ctx.restore();
      }
      const lx = x0 <= head + 1 ? head + 14 : x0 + 4; // keep the label clear of the pen rail
      if (x1 - lx > 14) { ctx.globalAlpha = 0.9; ctx.fillStyle = pal.other; ctx.fillText(b.inhale ? 'IN' : 'OUT', lx, top + 12); }
      ctx.restore();
    }
  }

  // The grid is printed on the paper: vertical lines move, horizontal lines do not.
  const minor = new Path2D(), major = new Path2D();
  const first = Math.floor(now - head / K) - 1, last = Math.ceil(now + (w - head) / K) + 1;
  for (let m = first; m <= last; m++) {
    const x = Math.round(X(m)) + 0.5;
    (m % 5 === 0 ? major : minor).moveTo(x, top); (m % 5 === 0 ? major : minor).lineTo(x, bot);
  }
  for (let y = top, i = 0; y <= bot + 0.1; y += K, i++) {
    const yy = Math.round(y) + 0.5;
    (i % 5 === 0 ? major : minor).moveTo(0, yy); (i % 5 === 0 ? major : minor).lineTo(w, yy);
  }
  ctx.lineWidth = 0.6; ctx.strokeStyle = pal.gridMinor; ctx.stroke(minor);
  ctx.lineWidth = 1; ctx.strokeStyle = pal.gridMajor; ctx.stroke(major);

  // Printed margins: stamp band on top, sprocket holes along the bottom.
  ctx.fillStyle = pal.margin; ctx.fillRect(0, 0, w, top); ctx.fillRect(0, bot, w, h - bot);
  ctx.fillStyle = pal.bezel;
  for (let m = Math.floor(first / 5) * 5; m <= last; m += 5) {
    const x = X(m);
    ctx.beginPath(); ctx.roundRect?.(x - 1.5, bot + 5, 3, 6, 1) ?? ctx.rect(x - 1.5, bot + 5, 3, 6); ctx.fill();
  }

  // Timing marks, breath marks and stamps, behind the pen only.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, head + 1, h); ctx.clip();
  ctx.fillStyle = pal.stamp;
  for (const m of v.tape.marks) {
    const x = X(m.p);
    if (x < -120 || x > head) continue;
    if (m.kind === 'sec') ctx.fillRect(Math.round(x), top, 1, 5);
    else if (m.kind === 'in' || m.kind === 'out') {
      ctx.globalAlpha = 0.7; ctx.font = `500 8.5px ${pal.mono}`;
      ctx.fillRect(Math.round(x), bot - 11, 1, 11); ctx.fillText(m.kind === 'in' ? 'IN' : 'OUT', x + 3, bot - 3);
      ctx.globalAlpha = 1;
    } else if (m.text) {
      ctx.globalAlpha = 0.85; ctx.font = `500 9.5px ${pal.mono}`;
      ctx.fillText(m.text, x + 3, 15); ctx.fillRect(Math.round(x), 4, 1, top - 4);
      ctx.globalAlpha = 1;
    }
  }

  // Traces. Pen 2's baseline sits above pen 1's by its separation; they meet when in step.
  const mid = top + (bot - top) * 0.58, amp = 6 * K, sepPx = PAPER.maxSepMm * K;
  const other: Pt[] = [], you: Pt[] = [];
  let otherAlpha = 0;
  for (const p of v.tape.other) {
    const x = X(p.p); if (x < -6) continue;
    other.push({ x, y: mid - sepPx * p.sep - (p.v - 0.35) * amp * 1.05, c: 1 }); otherAlpha = p.alpha;
  }
  for (const p of v.tape.you) {
    const x = X(p.p); if (x < -6) continue;
    you.push({ x, y: mid - Math.max(-1.8, Math.min(1.8, p.v)) * amp, c: p.c });
  }
  ink(ctx, other, pal.other, 1.5, otherAlpha);
  ink(ctx, you, pal.you, 1.8);
  ctx.restore();

  if (v.banner) {
    ctx.save();
    ctx.translate(w / 2 - (v.pens ? 30 : 0), (top + bot) / 2); ctx.rotate(-0.03);
    ctx.font = `500 15px ${pal.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(v.banner).width + 24;
    ctx.globalAlpha = 0.85; ctx.strokeStyle = pal.stamp; ctx.lineWidth = 1.5; ctx.strokeRect(-tw / 2, -16, tw, 32);
    ctx.fillStyle = pal.stamp; ctx.fillText(v.banner, 0, 1);
    ctx.restore();
  }

  if (v.pens) {
    // Pen rail at the write head, then the two styluses (pen 2 first, pen 1 on top).
    ctx.fillStyle = pal.bezel; ctx.globalAlpha = 0.85; ctx.fillRect(head + 6, 0, 3, h); ctx.globalAlpha = 1;
    const lastOther = other[other.length - 1];
    const lastYou = you[you.length - 1];
    if (lastOther && otherAlpha > 0.05) stylus(ctx, head, lastOther.y, pal.other, false, pal.bezel, otherAlpha);
    stylus(ctx, head, lastYou && v.contact > 0 ? lastYou.y : mid, pal.you, v.contact === 0, pal.bezel, 1);
    // Roller shadows where the paper enters and leaves the window.
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,.2)'); g.addColorStop(0.05, 'rgba(0,0,0,0)');
    g.addColorStop(0.95, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.2)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
}

function stylus(ctx: CanvasRenderingContext2D, head: number, y: number, color: string, lifted: boolean, body: string, alpha: number) {
  const lift = lifted ? 6 : 0;
  ctx.save();
  ctx.globalAlpha = alpha;
  // contact shadow: tight when the pen touches the paper, offset and soft when it is lifted
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath(); ctx.ellipse(head + 3 + lift, y + 2 + lift, 5 + lift * 0.4, 3 + lift * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(head, y - lift); ctx.lineTo(head + 36, y - 6 - lift); ctx.lineTo(head + 36, y + 6 - lift); ctx.closePath(); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(head + 25, y - lift, 3.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** The paper-speed dial. pos 0 = OUT (slow), 1 = IN (fast). */
export function drawDial(canvas: HTMLCanvasElement, pos: number, pal: Palette & { face: string; text: string; needle: string }): void {
  const { ctx, w, h } = fit(canvas);
  if (!ctx || !w) return;
  const cx = w / 2, cy = h - 6, r = Math.min(w / 2 - 8, h - 14);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = pal.face; ctx.beginPath(); ctx.arc(cx, cy, r + 6, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = pal.text; ctx.lineWidth = 1;
  const ticks = new Path2D();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI, r0 = i % 5 ? r - 4 : r - 8;
    ticks.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ticks.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.stroke(ticks);
  ctx.font = `500 8px ${pal.mono}`; ctx.fillStyle = pal.text;
  ctx.textAlign = 'left'; ctx.fillText('OUT', cx - r - 2, cy - 1);
  ctx.textAlign = 'right'; ctx.fillText('IN', cx + r + 2, cy - 1);
  const a = Math.PI + Math.max(0, Math.min(1, pos)) * Math.PI;
  ctx.strokeStyle = pal.needle; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); ctx.stroke();
  ctx.fillStyle = pal.text; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
}
