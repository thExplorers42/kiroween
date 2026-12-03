/* Night Watch drawing kit (typed port of design/round2/night-draw.js).
 * Times are "night seconds" since the recording started. Wall-clock labels take
 * `clockStart` (epoch ms of night second 0) and use the local time zone.
 * Path functions return SVG "d" strings with coordinates rounded to 0.1 px. */

// ---------- types ----------
export interface Wave { step: number; peak: number[]; rms: number[] }
/** db[column][band], bands low->high. An empty column means no audio (a gap). */
export interface Spec { step: number; bands: number[]; db: number[][] }
export type Level = [number, number][];
export interface NightEventLike { kind: string; start: number; end: number; peakExcess?: number }
export interface Stretch { start: number; end: number; count: number; peak: number }
export interface HourTick { t: number; label: string; clock: string; ampm: string }
export type RGB = [number, number, number];
export type Palette = (v: number) => RGB;

// ---------- small helpers ----------
const r1 = (v: number): string => String(Math.round(v * 10) / 10);
const pt = (x: number, y: number): string => `${r1(x)} ${r1(y)}`;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const pad2 = (n: number): string => (n < 10 ? '0' : '') + n;
const maxOf = (a: number[]): number => a.reduce((m, v) => (v > m ? v : m), 0);
const h12 = (h: number): number => h % 12 || 12;

// ---------- clock ----------
/** Local wall-clock label for night second `t`. Default "03:12:01". */
export function clockAt(clockStart: number, t: number, opts?: { seconds?: boolean; ampm?: boolean }): string {
  const ampm = opts?.ampm ?? false;
  const seconds = opts?.seconds ?? !ampm; // 12 h style drops seconds unless asked
  const d = new Date(clockStart + Math.floor(t) * 1000);
  const tail = ':' + pad2(d.getMinutes()) + (seconds ? ':' + pad2(d.getSeconds()) : '');
  if (!ampm) return pad2(d.getHours()) + tail;
  return h12(d.getHours()) + tail + (d.getHours() < 12 ? ' AM' : ' PM');
}

/** Horizontal pixel of night second `t` in the window [from, to]. */
export function xAt(t: number, width: number, from: number, to: number): number {
  return ((t - from) / (to - from)) * width;
}

/** Each whole local clock hour inside [from, to]. */
export function hourTicks(clockStart: number, from: number, to: number): HourTick[] {
  const out: HourTick[] = [];
  const d = new Date(clockStart + from * 1000);
  const onHour = d.getMinutes() === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0;
  d.setMinutes(0, 0, 0);
  if (!onHour) d.setHours(d.getHours() + 1); // setHours keeps local hours correct across DST
  for (let guard = 0; guard < 10000; guard++) {
    const t = (d.getTime() - clockStart) / 1000;
    if (t > to) break;
    const h = d.getHours();
    out.push({ t, label: pad2(h), clock: pad2(h) + ':00', ampm: h12(h) + (h < 12 ? ' AM' : ' PM') });
    d.setHours(h + 1);
  }
  return out;
}

// ---------- waveform ----------
/** One column per pixel: max of peak, mean of rms. Empty input gives zeros. */
function columns(wave: Wave, n: number, from: number, to: number): { pk: number[]; rm: number[] } {
  const pk = new Array<number>(n).fill(0);
  const rm = new Array<number>(n).fill(0);
  const len = Math.min(wave.peak.length, wave.rms.length);
  if (len === 0 || !(to > from) || !(wave.step > 0)) return { pk, rm };
  const span = (to - from) / n;
  for (let c = 0; c < n; c++) {
    let i0 = Math.floor((from + c * span) / wave.step);
    let i1 = Math.max(i0, Math.ceil((from + (c + 1) * span) / wave.step) - 1);
    i0 = clamp(i0, 0, len - 1);
    i1 = clamp(i1, 0, len - 1);
    let mx = 0;
    let sum = 0;
    for (let i = i0; i <= i1; i++) {
      if (wave.peak[i] > mx) mx = wave.peak[i];
      sum += wave.rms[i];
    }
    pk[c] = mx;
    rm[c] = sum / (i1 - i0 + 1);
  }
  return { pk, rm };
}
const scaled = (a: number, norm: number, gamma: number, gain: number): number =>
  Math.min(1, Math.pow(Math.max(a, 0) / norm, gamma) * gain);

export function wavePaths(
  wave: Wave,
  o: { width: number; height: number; from?: number; to?: number; gain?: number; gamma?: number; mirror?: boolean; minPx?: number },
): { peak: string; rms: string } {
  const W = o.width, H = o.height;
  const from = o.from ?? 0, to = o.to ?? wave.peak.length * wave.step;
  const gain = o.gain ?? 1, gamma = o.gamma ?? 0.6, mirror = o.mirror ?? true, minPx = o.minPx ?? 0.5;
  const norm = maxOf(wave.peak) || 1; // both arrays share the peak maximum so rms sits inside peak
  const n = Math.max(1, Math.round(W));
  const cols = columns(wave, n, from, to);
  const mid = H / 2;
  const area = (vals: number[]): string => {
    const top: string[] = [];
    const bot: string[] = [];
    for (let c = 0; c < n; c++) {
      const v = scaled(vals[c], norm, gamma, gain), x = c + 0.5;
      if (mirror) {
        const half = Math.min(mid, Math.max(v * mid, minPx / 2));
        top.push(pt(x, mid - half));
        bot.push(pt(x, mid + half));
      } else {
        top.push(pt(x, H - Math.min(H, Math.max(v * H, minPx))));
        bot.push(pt(x, H));
      }
    }
    return 'M' + top.join('L') + 'L' + bot.reverse().join('L') + 'Z';
  };
  return { peak: area(cols.pk), rms: area(cols.rm) };
}

export function barsPath(
  wave: Wave,
  o: { width: number; height: number; from?: number; to?: number; bar?: number; gapPx?: number; gamma?: number; mirror?: boolean },
): string {
  const W = o.width, H = o.height;
  const from = o.from ?? 0, to = o.to ?? wave.peak.length * wave.step;
  const bar = o.bar ?? 2, gap = o.gapPx ?? 1, gamma = o.gamma ?? 0.6, mirror = o.mirror ?? false;
  const norm = maxOf(wave.peak) || 1;
  const slots = Math.max(1, Math.floor(W / (bar + gap)));
  const cols = columns(wave, slots, from, to);
  const d: string[] = [];
  for (let s = 0; s < slots; s++) {
    const h = Math.max(1, scaled(cols.pk[s], norm, gamma, 1) * (mirror ? H / 2 : H));
    const x = s * (bar + gap), y = mirror ? H / 2 - h : H - h, hh = mirror ? h * 2 : h;
    d.push('M' + pt(x, y) + 'h' + r1(bar) + 'v' + r1(hh) + 'h' + r1(-bar) + 'Z');
  }
  return d.join('');
}

/** Step line of [t, dB over floor]; 0 dB at the bottom, `max` dB at the top. */
export function levelPath(level: Level, o: { width: number; height: number; from: number; to: number; max?: number }): string {
  const { width: W, height: H, from, to } = o;
  const max = o.max ?? 45;
  let d = '';
  let started = false;
  for (const [t, v] of level) {
    if (t < from - 10 || t > to) continue;
    const x = clamp(xAt(t, W, from, to), 0, W);
    const y = H - clamp(v / max, 0, 1) * H;
    d += started ? 'H' + r1(x) + 'V' + r1(y) : 'M' + pt(x, y);
    started = true;
  }
  return d;
}

// ---------- palettes ----------
/** Linear colour ramp from stops [position 0..1, '#rrggbb']. */
export function ramp(stops: [number, string][]): Palette {
  const s = stops.map(([p, h]) => [p, parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] as const);
  return (v0: number): RGB => {
    const v = clamp(v0, 0, 1);
    for (let i = 1; i < s.length; i++) {
      if (v <= s[i][0]) {
        const a = s[i - 1], b = s[i], f = (v - a[0]) / (b[0] - a[0]);
        return [Math.round(a[1] + (b[1] - a[1]) * f), Math.round(a[2] + (b[2] - a[2]) * f), Math.round(a[3] + (b[3] - a[3]) * f)];
      }
    }
    const last = s[s.length - 1];
    return [last[1], last[2], last[3]];
  };
}

export const palettes: { ir: Palette; ink: Palette; graphite: Palette; amber: Palette } = {
  ir: ramp([[0, '#0b0d0c'], [0.35, '#26302a'], [0.7, '#7f8f81'], [1, '#dfe9db']]),
  ink: ramp([[0, '#fbf8f1'], [1, '#1c1a17']]),
  graphite: ramp([[0, '#ffffff'], [0.5, '#9aa0ab'], [1, '#222222']]),
  amber: ramp([[0, '#0b0d0c'], [1, '#ecd27a']]),
};

const resolvePalette = (p: Palette | keyof typeof palettes | undefined): Palette =>
  typeof p === 'function' ? p : palettes[p ?? 'ir'];

// ---------- spectrogram ----------
/** Column range [c0, c1) covering night seconds [from, to]; c0 === c1 when there are no columns. */
function colRange(spec: Spec, from: number, to: number): [number, number] {
  const len = spec.db.length;
  if (len === 0) return [0, 0];
  const c0 = clamp(Math.floor(from / spec.step), 0, len - 1);
  const c1 = clamp(Math.ceil(to / spec.step), c0 + 1, len);
  return [c0, c1];
}

/** Percentile range of the dB values in [from, to], skipping empty (gap) columns. hi > lo always. */
export function specRange(spec: Spec, from: number, to: number, pLo = 0.05, pHi = 0.995): { lo: number; hi: number } {
  const [c0, c1] = colRange(spec, from, to);
  const vals: number[] = [];
  for (let c = c0; c < c1; c++) for (const v of spec.db[c]) if (Number.isFinite(v)) vals.push(v);
  if (vals.length === 0) return { lo: 0, hi: 40 };
  vals.sort((a, z) => a - z);
  const q = (p: number): number => vals[Math.min(vals.length - 1, Math.max(0, Math.floor(p * vals.length)))];
  const lo = q(pLo);
  let hi = q(pHi);
  if (hi <= lo) hi = lo + 1;
  return { lo, hi };
}

/** Pure RGBA image, one pixel per column x band, low band on the bottom row. */
export function spectrogramPixels(
  spec: Spec,
  o: { from: number; to: number; palette: Palette | keyof typeof palettes; lo?: number; hi?: number },
): { width: number; height: number; data: Uint8ClampedArray; lo: number; hi: number; sx: number; sw: number } {
  const pal = resolvePalette(o.palette);
  const range = specRange(spec, o.from, o.to);
  const lo = o.lo ?? range.lo;
  let hi = o.hi ?? range.hi;
  if (hi <= lo) hi = lo + 1;
  const [c0, c1] = colRange(spec, o.from, o.to);
  const nc = c1 - c0;
  const nb = Math.max(0, spec.bands.length - 1);
  const data = new Uint8ClampedArray(nc * nb * 4);
  const gap = pal(0);
  for (let c = 0; c < nc; c++) {
    const col = spec.db[c0 + c];
    for (let b = 0; b < nb; b++) {
      const rgb = col.length === 0 ? gap : pal(clamp((col[b] - lo) / (hi - lo), 0, 1));
      const k = ((nb - 1 - b) * nc + c) * 4;
      data[k] = rgb[0];
      data[k + 1] = rgb[1];
      data[k + 2] = rgb[2];
      data[k + 3] = 255;
    }
  }
  // The range may start/end inside a column: callers crop the source so the time axis stays exact.
  const sx = o.from / spec.step - c0;
  const sw = (o.to - o.from) / spec.step;
  return { width: nc, height: nb, data, lo, hi, sx, sw };
}

/** Draw the spectrogram into a canvas at CSS size width x height (scaled by devicePixelRatio). */
export function drawSpectrogram(
  canvas: HTMLCanvasElement,
  spec: Spec,
  o: { from: number; to: number; width: number; height: number; palette?: Palette | keyof typeof palettes; lo?: number; hi?: number },
): { lo: number; hi: number } {
  const dpr = globalThis.devicePixelRatio || 1;
  canvas.width = Math.round(o.width * dpr);
  canvas.height = Math.round(o.height * dpr);
  canvas.style.width = o.width + 'px';
  canvas.style.height = o.height + 'px';
  const px = spectrogramPixels(spec, { from: o.from, to: o.to, palette: o.palette ?? 'ir', lo: o.lo, hi: o.hi });
  const ctx = canvas.getContext('2d');
  if (!ctx) return { lo: px.lo, hi: px.hi };
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (px.width === 0 || px.height === 0) return { lo: px.lo, hi: px.hi };
  // Draw at data resolution on an offscreen canvas, then scale up without smoothing.
  const off = document.createElement('canvas');
  off.width = px.width;
  off.height = px.height;
  const octx = off.getContext('2d');
  if (!octx) return { lo: px.lo, hi: px.hi };
  const img = octx.createImageData(px.width, px.height);
  img.data.set(px.data);
  octx.putImageData(img, 0, 0);
  ctx.drawImage(off, px.sx, 0, Math.min(px.sw, px.width - px.sx), px.height, 0, 0, canvas.width, canvas.height);
  return { lo: px.lo, hi: px.hi };
}

// ---------- events ----------
/** Merge events of one kind closer than `gap` s; keep runs of at least `min` s. */
export function stretches(events: NightEventLike[], o?: { kind?: string; gap?: number; min?: number }): Stretch[] {
  const kind = o?.kind ?? 'snore', gap = o?.gap ?? 90, min = o?.min ?? 120;
  const out: Stretch[] = [];
  let cur: Stretch | null = null;
  for (const e of events) {
    if (e.kind !== kind) continue;
    const pk = e.peakExcess ?? 0;
    if (cur && e.start - cur.end < gap) {
      cur.end = Math.max(cur.end, e.end);
      cur.count++;
      cur.peak = Math.max(cur.peak, pk);
    } else {
      if (cur && cur.end - cur.start >= min) out.push(cur);
      cur = { start: e.start, end: e.end, count: 1, peak: pk };
    }
  }
  if (cur && cur.end - cur.start >= min) out.push(cur);
  return out;
}

/** Count of events of one kind starting in each of `bins` equal slices of [from, to). */
export function density(events: NightEventLike[], o: { kind?: string; from: number; to: number; bins: number }): number[] {
  const kind = o.kind ?? 'snore';
  const n = Math.max(1, Math.floor(o.bins));
  const out = new Array<number>(n).fill(0);
  if (!(o.to > o.from)) return out;
  for (const e of events) {
    if (e.kind !== kind || e.start < o.from || e.start >= o.to) continue;
    out[Math.min(n - 1, Math.floor(((e.start - o.from) / (o.to - o.from)) * n))]++;
  }
  return out;
}

/** "2 h 45 m" / "46 m" / "27.4 s" / "27 s". */
export function fmtDur(seconds: number): string {
  if (seconds >= 3600) {
    const tm = Math.round(seconds / 60);
    return Math.floor(tm / 60) + ' h ' + (tm % 60) + ' m';
  }
  if (seconds >= 60) return Math.round(seconds / 60) + ' m';
  return Math.round(seconds * 10) / 10 + ' s';
}

// ---------- marks ----------
/** |<---->| dimension line with small arrowheads. */
export function bracketPath(x0: number, x1: number, y: number, tick = 6): string {
  const a = Math.min(tick * 0.6, Math.abs(x1 - x0) / 4);
  return (
    'M' + pt(x0, y - tick) + 'V' + r1(y + tick) + 'M' + pt(x1, y - tick) + 'V' + r1(y + tick) +
    'M' + pt(x0, y) + 'H' + r1(x1) +
    'M' + pt(x0 + a, y - a / 2) + 'L' + pt(x0, y) + 'L' + pt(x0 + a, y + a / 2) +
    'M' + pt(x1 - a, y - a / 2) + 'L' + pt(x1, y) + 'L' + pt(x1 - a, y + a / 2)
  );
}

/** mulberry32: small deterministic PRNG returning [0, 1). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth curve through points using quadratic segments between midpoints. */
function smooth(p: [number, number][]): string {
  let d = 'M' + pt(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) {
    d += 'Q' + pt(p[i][0], p[i][1]) + ' ' + pt((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
  }
  const last = p[p.length - 1];
  return d + 'L' + pt(last[0], last[1]);
}

export function roughLine(x0: number, y0: number, x1: number, y1: number, o?: { seed?: number; wobble?: number }): string {
  const rnd = rng(o?.seed ?? 1), wob = o?.wobble ?? 1.2;
  const dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const n = Math.max(2, Math.round(len / 14));
  const bow = (rnd() - 0.5) * wob * 2;
  const p: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const off = bow * Math.sin(Math.PI * f) + (i === 0 || i === n ? 0 : (rnd() - 0.5) * wob);
    p.push([x0 + dx * f + nx * off, y0 + dy * f + ny * off]);
  }
  return smooth(p);
}

export function roughEllipse(
  cx: number, cy: number, rx: number, ry: number,
  o?: { seed?: number; wobble?: number; overshoot?: number },
): string {
  const rnd = rng(o?.seed ?? 1), wob = o?.wobble ?? 1.5, over = o?.overshoot ?? 0.15;
  const a0 = rnd() * Math.PI * 2;
  const sweep = Math.PI * 2 * (1 + over);
  const n = Math.max(12, Math.round(sweep / 0.35));
  const p: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, a = a0 + sweep * f;
    const drift = 1 + 0.06 * f; // second pass lands slightly outside the start, like a pen
    p.push([cx + Math.cos(a) * rx * drift + (rnd() - 0.5) * wob, cy + Math.sin(a) * ry * drift + (rnd() - 0.5) * wob]);
  }
  return smooth(p);
}
