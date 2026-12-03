/**
 * "Tonight, beat by beat": your rate with its error band walking down to meet
 * the other heart's stepped line. Stretches with no reading are shaded and
 * labelled, and your line has a gap there; nothing is interpolated.
 * Pure helpers are exported for tests; drawSessionChart needs a canvas.
 */
import type { SeriesPoint } from './app';
import { SCRIPT } from './coach';

export const TOTAL_S = SCRIPT.baseline + SCRIPT.paced + SCRIPT.after;

export interface ChartColors { ink: string; muted: string; rule: string; you: string; youSoft: string; other: string; card: string; heart: string; font: string }

/** bpm axis: covers every value and band with a little room, in steps of 10, at least 20 bpm tall. */
export function chartRange(series: SeriesPoint[]): { lo: number; hi: number } {
  let lo = Infinity, hi = -Infinity;
  for (const p of series) {
    if (p.you !== null) { lo = Math.min(lo, p.you - p.pm); hi = Math.max(hi, p.you + p.pm); }
    if (p.other !== null) { lo = Math.min(lo, p.other); hi = Math.max(hi, p.other); }
  }
  if (!Number.isFinite(lo)) return { lo: 50, hi: 90 };
  let a = Math.floor((lo - 2) / 10) * 10, b = Math.ceil((hi + 2) / 10) * 10;
  if (b - a < 20) { const mid = (a + b) / 2; a = Math.floor((mid - 10) / 10) * 10; b = a + 20; }
  return { lo: a, hi: b };
}

/** Stretches with no reading, merged when closer than 1.5 s: [start, end, why]. */
export function gapSpans(series: SeriesPoint[]): [number, number, 'moved' | 'unclear'][] {
  const out: [number, number, 'moved' | 'unclear'][] = [];
  for (const p of series) {
    if (!p.gap) continue;
    const last = out[out.length - 1];
    if (last && p.t - last[1] <= 1.5) { last[1] = p.t; if (p.gap === 'moved') last[2] = 'moved'; }
    else out.push([p.t, p.t, p.gap]);
  }
  return out;
}

/** Runs of consecutive points that have a value for `key` (a null breaks the line). */
export function runs(series: SeriesPoint[], key: 'you' | 'other'): SeriesPoint[][] {
  const out: SeriesPoint[][] = [];
  let cur: SeriesPoint[] = [];
  for (const p of series) {
    if (p[key] === null) { if (cur.length) out.push(cur); cur = []; continue; }
    cur.push(p);
  }
  if (cur.length) out.push(cur);
  return out;
}

function fit(canvas: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

export function drawSessionChart(canvas: HTMLCanvasElement, series: SeriesPoint[], c: ChartColors, opts: { live?: boolean; happy?: boolean } = {}): void {
  const { ctx, w, h } = fit(canvas);
  if (!ctx || !w || !h) return;
  ctx.clearRect(0, 0, w, h);
  const L = 30, R = 30, T = 22, B = 26;
  const { lo, hi } = chartRange(series);
  const X = (s: number) => L + ((w - L - R) * Math.min(TOTAL_S, Math.max(0, s))) / TOTAL_S;
  const Y = (b: number) => T + ((h - T - B) * (hi - b)) / (hi - lo);
  ctx.font = `500 13px ${c.font}`; ctx.textBaseline = 'middle';

  // quiet rate lines every 10 bpm
  for (let b = lo; b <= hi; b += 10) {
    ctx.strokeStyle = c.rule; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, Math.round(Y(b)) + 0.5); ctx.lineTo(w - R, Math.round(Y(b)) + 0.5); ctx.stroke();
    ctx.fillStyle = c.muted; ctx.textAlign = 'left'; ctx.fillText(String(b), 0, Y(b));
  }
  // phases along the bottom
  ctx.textBaseline = 'alphabetic';
  const phases: [number, number, string][] = [
    [0, SCRIPT.baseline, 'Before'], [SCRIPT.baseline, SCRIPT.baseline + SCRIPT.paced, 'Slow breathing'], [SCRIPT.baseline + SCRIPT.paced, TOTAL_S, 'After'],
  ];
  for (const [a, b, name] of phases) {
    ctx.strokeStyle = c.muted; ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.moveTo(X(a) + 2, h - B + 6); ctx.lineTo(X(b) - 2, h - B + 6); ctx.stroke(); ctx.globalAlpha = 1;
    if (X(b) - X(a) > ctx.measureText(name).width + 6) { ctx.fillStyle = c.muted; ctx.fillText(name, X(a) + 2, h - 4); }
  }
  if (!series.length) return;

  // stretches with no reading: shaded, labelled once each
  let lastLabelEnd = -Infinity;
  for (const [a, b, why] of gapSpans(series)) {
    const x0 = X(a - 0.25), x1 = Math.max(x0 + 3, X(b + 0.25));
    ctx.fillStyle = c.rule; ctx.fillRect(x0, T, x1 - x0, h - T - B);
    const label = why === 'moved' ? 'finger moved' : 'no reading';
    const tw = ctx.measureText(label).width;
    const lx = Math.max(L, Math.min(w - R - tw, (x0 + x1) / 2 - tw / 2));
    if (b - a >= 2 && lx > lastLabelEnd + 6) { ctx.fillStyle = c.muted; ctx.fillText(label, lx, T - 6); lastLabelEnd = lx + tw; }
  }

  // your error band, then your line (each run separately: gaps stay gaps)
  for (const run of runs(series, 'you')) {
    ctx.beginPath();
    run.forEach((p, i) => { const x = X(p.t), y = Y(p.you! + p.pm); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    for (let i = run.length - 1; i >= 0; i--) ctx.lineTo(X(run[i].t), Y(run[i].you! - run[i].pm));
    ctx.closePath(); ctx.fillStyle = c.youSoft; ctx.fill();
  }
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // the other heart: a stepped line (it only ever steps down)
  ctx.strokeStyle = c.other; ctx.lineWidth = 2.4;
  for (const run of runs(series, 'other')) {
    ctx.beginPath();
    run.forEach((p, i) => { const x = X(p.t), y = Y(p.other!); if (i) { ctx.lineTo(x, Y(run[i - 1].other!)); ctx.lineTo(x, y); } else ctx.moveTo(x, y); });
    ctx.stroke();
  }
  ctx.strokeStyle = c.you; ctx.lineWidth = 2.4;
  for (const run of runs(series, 'you')) {
    ctx.beginPath();
    if (run.length === 1) { ctx.arc(X(run[0].t), Y(run[0].you!), 1.5, 0, Math.PI * 2); ctx.fillStyle = c.you; ctx.fill(); continue; }
    run.forEach((p, i) => { const x = X(p.t), y = Y(p.you!); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
  }

  // the newest values carry the two characters (live), or end dots (saved)
  const last = series[series.length - 1];
  const lastYou = [...series].reverse().find((p) => p.you !== null);
  const lastOther = [...series].reverse().find((p) => p.other !== null);
  if (opts.live) {
    ctx.save(); ctx.setLineDash([2, 4]); ctx.strokeStyle = c.muted; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.moveTo(X(last.t), T); ctx.lineTo(X(last.t), h - B); ctx.stroke(); ctx.restore();
  }
  if (lastOther) ghost(ctx, X(lastOther.t) + 14, Y(lastOther.other!) + 8, 9, c.other, c.card, !!opts.happy);
  if (lastYou) heart(ctx, X(lastYou.t) + 14, Y(lastYou.you!) - 10, 10, c.heart, c.card, !!opts.happy);
}

/** A small red heart with a face: "you". */
export function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string, face: string, happy: boolean): void {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.moveTo(0, s * 0.9);
  ctx.bezierCurveTo(-s * 1.2, s * 0.1, -s, -s * 0.95, 0, -s * 0.35);
  ctx.bezierCurveTo(s, -s * 0.95, s * 1.2, s * 0.1, 0, s * 0.9);
  ctx.fillStyle = fill; ctx.fill();
  eyes(ctx, s, face, happy);
  ctx.restore();
}

/** A small ghost: "the other heart". */
export function ghost(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, face: string, happy: boolean): void {
  ctx.save(); ctx.translate(x, y - r * 0.2);
  ctx.beginPath(); ctx.moveTo(-r, 0); ctx.arc(0, 0, r, Math.PI, 0); ctx.lineTo(r, r * 1.05);
  for (let i = 0; i < 3; i++) { const a = r - (i * 2 * r) / 3, b = r - ((i + 1) * 2 * r) / 3; ctx.quadraticCurveTo((a + b) / 2, r * 1.4, b, r * 1.05); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  eyes(ctx, r, face, happy);
  ctx.restore();
}

function eyes(ctx: CanvasRenderingContext2D, s: number, color: string, happy: boolean) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (const sd of [-1, 1]) {
    if (happy) { ctx.lineWidth = Math.max(1.4, s * 0.14); ctx.beginPath(); ctx.arc(sd * s * 0.32, s * 0.04, s * 0.13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    else { ctx.beginPath(); ctx.ellipse(sd * s * 0.32, -s * 0.05, s * 0.1, s * 0.15, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}
