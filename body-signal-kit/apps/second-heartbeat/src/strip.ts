import type { StoredSession } from '@bsk/engine';
import type { HeartSummary } from './app';
import { EXCERPT_S, type StripExcerpt } from './paper';
import { SCRIPT } from './coach';

/** Printed gap between panels, CSS px. */
export const PANEL_GAP = 10;
/** 1 mm of paper is 4 CSS px. */
const MM = 4;
/** Top margin band that holds the printed labels. Ink never enters it. */
const LABEL_BAND = 24;

export type PanelKey = 'before' | 'paced' | 'after';
export interface StripPanel {
  key: PanelKey;
  label: 'BEFORE' | 'PACED 6/MIN' | 'AFTER';
  x: number;
  w: number;
  empty: boolean;
  /** Inclusive [start, end] index ranges of consecutive non-null pen 1 samples. */
  runs: [number, number][];
}

const LABELS: Record<PanelKey, StripPanel['label']> = {
  before: 'BEFORE',
  paced: 'PACED 6/MIN',
  after: 'AFTER',
};

function runsOf(samples: readonly (number | null)[] | undefined): [number, number][] {
  const runs: [number, number][] = [];
  if (!samples) return runs;
  let start = -1;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    const ok = typeof v === 'number' && Number.isFinite(v);
    if (ok && start < 0) start = i;
    if (!ok && start >= 0) { runs.push([start, i - 1]); start = -1; }
  }
  if (start >= 0) runs.push([start, samples.length - 1]);
  return runs;
}

/** Three panels (before, paced, after) separated by printed gaps. Pure. */
export function stripLayout(excerpt: StripExcerpt | undefined, width: number): StripPanel[] {
  const keys: PanelKey[] = ['before', 'paced', 'after'];
  const usable = Math.max(0, width - PANEL_GAP * 2);
  const w = usable / 3;
  return keys.map((key, i) => {
    const runs = runsOf(excerpt?.[key]);
    return { key, label: LABELS[key], x: i * (w + PANEL_GAP), w, empty: runs.length === 0, runs };
  });
}

const whole = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n);

/** The strip's footer, in plain words. Never attributes a change to the exercise. */
export function footerLine(s: HeartSummary): string {
  const parts: string[] = [];
  if (whole(s.before) && whole(s.after)) {
    const d = Math.round(s.before) - Math.round(s.after);
    parts.push(d > 0 ? `${d} bpm lower` : d < 0 ? `${-d} bpm higher` : 'No change');
  } else {
    parts.push('Not enough clean signal to compare');
  }
  // `steps` counts the other heart's step-downs; the paced phase is SCRIPT.paced seconds long.
  parts.push(`in step ${Math.round(s.timeInStep)} of ${SCRIPT.paced} s`);
  if (whole(s.phantomStart) && whole(s.phantomEnd)) {
    parts.push(`pen 2 slowed ${Math.round(s.phantomStart)} → ${Math.round(s.phantomEnd)}`);
  }
  return parts.join(' · ');
}

export function placementLabel(s: HeartSummary, mode: 'live' | 'demo'): string {
  if (mode === 'demo') return 'Demo';
  return s.placement === 'face' ? 'Face, beta' : 'Fingertip';
}

interface Tokens {
  paper: string; margin: string; minor: string; major: string;
  you: string; other: string; stamp: string; text: string; muted: string;
  mono: string; sans: string;
}

function readTokens(): Tokens {
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return {
    paper: v('--paper'), margin: v('--paper-margin'), minor: v('--grid-minor'), major: v('--grid-major'),
    you: v('--ink-you'), other: v('--ink-other'), stamp: v('--stamp'), text: v('--on-paper'), muted: v('--on-paper-muted'),
    mono: v('--mono') || 'monospace', sans: v('--sans') || 'sans-serif',
  };
}

function drawGrid(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: Tokens): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (const [step, color] of [[MM, t.minor], [MM * 5, t.major]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = step === MM ? 0.6 : 1;
    ctx.beginPath();
    for (let gx = 0; gx <= w; gx += step) { ctx.moveTo(x + gx + 0.5, y); ctx.lineTo(x + gx + 0.5, y + h); }
    for (let gy = 0; gy <= h; gy += step) { ctx.moveTo(x, y + gy + 0.5); ctx.lineTo(x + w, y + gy + 0.5); }
    ctx.stroke();
  }
  ctx.restore();
}

/** Matte ink: a faint wide bleed under a core whose width and alpha follow pen speed. */
function inkRun(ctx: CanvasRenderingContext2D, pts: [number, number][], color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (pts.length === 1) {
    ctx.globalAlpha = 0.07; ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 3, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  ctx.globalAlpha = 0.07;
  ctx.lineWidth = 6;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const slow = 1 - Math.min(1, len / 14); // 0 = fast stroke, 1 = slow
    ctx.globalAlpha = 0.45 + 0.5 * slow;
    ctx.lineWidth = 1 + 1.2 * slow;
    ctx.beginPath();
    ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
    ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStripInto(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
  summary: HeartSummary, t: Tokens,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = t.paper;
  ctx.fillRect(0, 0, width, height);
  drawGrid(ctx, 0, 0, width, height, t);

  const ex = summary.excerpt;
  const panels = stripLayout(ex, width);
  const base = LABEL_BAND + (height - LABEL_BAND) / 2;
  const amp = (height - LABEL_BAND) / 2 - 8; // pen 1 spans about -1.5..1.5
  const k = amp / 1.5;
  const total = (ex?.fs ?? 30) * EXCERPT_S;

  for (const p of panels) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, 0, p.w, height);
    ctx.clip();
    // Printed panel edge and label, in the top margin band.
    ctx.fillStyle = t.margin;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(p.x, 0, p.w, LABEL_BAND);
    ctx.globalAlpha = 1;
    ctx.fillStyle = t.stamp;
    ctx.globalAlpha = 0.85;
    ctx.font = `500 10px ${t.mono}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(p.label, p.x + 6, LABEL_BAND / 2);
    ctx.globalAlpha = 1;

    if (p.empty || !ex) {
      ctx.fillStyle = t.stamp;
      ctx.globalAlpha = 0.85;
      ctx.textAlign = 'center';
      ctx.fillText('NO CLEAN SIGNAL', p.x + p.w / 2, base);
      ctx.restore();
      continue;
    }
    const xAt = (i: number) => p.x + (i / total) * p.w;
    if (p.key === 'paced' && ex.pacedOther.length) {
      // Pen 2 first, under pen 1, on the same baseline (they were in step by then).
      const pts: [number, number][] = ex.pacedOther.map((v, i) => [xAt(i), base - (v - 0.35) * k * (3 / 1.4) * 0.5]);
      inkRun(ctx, pts, t.other);
    }
    const samples = ex[p.key];
    for (const [a, b] of p.runs) {
      const pts: [number, number][] = [];
      for (let i = a; i <= b; i++) pts.push([xAt(i), base - (samples[i] as number) * k]);
      inkRun(ctx, pts, t.you);
    }
    ctx.restore();
  }
  ctx.restore();
}

function sizeCanvas(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Static draw of the three excerpts. Size comes from the canvas's CSS box. */
export function drawStrip(canvas: HTMLCanvasElement, summary: HeartSummary): void {
  const w = canvas.clientWidth || 320;
  const h = canvas.clientHeight || 140;
  const ctx = sizeCanvas(canvas, w, h);
  if (!ctx) return;
  drawStripInto(ctx, 0, 0, w, h, summary, readTokens());
}

const fmt = (n: number | null) => (whole(n) ? String(Math.round(n)) : '—');

/** The whole report as one 1080 px wide canvas, to keep as a PNG. */
export function renderStripImage(session: StoredSession<HeartSummary>): HTMLCanvasElement {
  const s = session.summary;
  const t = readTokens();
  const W = 1080, M = 48, H = 640;
  const canvas = document.createElement('canvas');
  const ctx = sizeCanvas(canvas, W, H);
  if (!ctx) return canvas;
  ctx.fillStyle = t.margin;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = t.paper;
  ctx.fillRect(M / 2, M / 2, W - M, H - M);
  drawGrid(ctx, M / 2, M / 2, W - M, H - M, t);

  const d = new Date(session.startedAt);
  const kind = session.mode === 'demo' ? 'DEMO' : (s.placement === 'face' ? 'FACE, BETA · LESS ACCURATE THAN A FINGERTIP' : 'FINGERTIP');
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = t.stamp;
  ctx.font = `500 20px ${t.mono}`;
  ctx.fillText(`${d.toLocaleDateString()} ${d.toLocaleTimeString()} · ${kind}`, M, 96);

  const numbers: [string, number | null][] = [['BEFORE', s.before], ['AFTER', s.after]];
  numbers.forEach(([label, value], i) => {
    const nx = M + i * 300;
    ctx.fillStyle = t.stamp;
    ctx.font = `500 16px ${t.mono}`;
    ctx.fillText(label, nx, 140);
    ctx.fillStyle = whole(value) ? t.you : t.muted;
    ctx.font = `600 84px ${t.sans}`;
    ctx.fillText(fmt(value), nx, 220);
    const nw = ctx.measureText(fmt(value)).width;
    ctx.fillStyle = t.muted;
    ctx.font = `400 18px ${t.mono}`;
    ctx.fillText('bpm', nx + nw + 10, 220);
  });

  drawStripInto(ctx, M, 260, W - M * 2, 220, s, t);

  ctx.fillStyle = t.text;
  ctx.font = `500 26px ${t.sans}`;
  ctx.fillText(footerLine(s), M, 530);
  ctx.fillStyle = t.muted;
  ctx.font = `400 18px ${t.sans}`;
  ctx.fillText('Camera pulse readings are estimates. Movement, light leaking around your finger and cold hands make them less reliable.', M, 566, W - M * 2);
  ctx.fillText('Estimate from a phone camera. Not a medical device.', M, 594);
  return canvas;
}
