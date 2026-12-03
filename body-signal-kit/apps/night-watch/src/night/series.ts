// Bounded summaries of a night of sound: a spectrogram and a waveform envelope.
// Both accumulators keep fixed-size typed arrays and merge adjacent columns
// (doubling the step) when they fill up, so memory stays flat for any length.
import { fft, hann } from '@bsk/engine';

export interface Wave { step: number; peak: number[]; rms: number[] }
export interface Spec { step: number; bands: number[]; db: number[][] }

const FRAME = 256;
/** A forward jump in `t` larger than this (s) discards the half-built frame. */
const JUMP = 0.5;
const round = (x: number, d: number) => { const m = 10 ** d; return Math.round(x * m) / m; };

/** Log-spaced band edges lo..hi (n+1 values) rounded to 0.1 Hz. */
function bandEdges(n: number, lo: number, hi: number): number[] {
  return Array.from({ length: n + 1 }, (_, i) => round(lo * (hi / lo) ** (i / n), 1));
}

/**
 * Bins whose centre frequency falls in [edge_i, edge_i+1) as [start, end) ranges.
 * A band narrower than one bin uses the nearest bin (same idea as build-night.ts).
 */
function bandRanges(edges: number[], size: number, sampleRate: number): { start: Int32Array; end: Int32Array } {
  const n = edges.length - 1, binHz = sampleRate / size, half = size / 2;
  const start = new Int32Array(n), end = new Int32Array(n);
  for (let b = 0; b < n; b++) {
    const lo = edges[b], hi = edges[b + 1];
    let k0 = Math.max(1, Math.ceil(lo / binHz));
    if (k0 * binHz < lo) k0++;
    let k1 = k0;
    while (k1 <= half && k1 * binHz < hi) k1++;
    if (k1 === k0) {
      k0 = Math.min(half, Math.max(1, Math.round(Math.sqrt(lo * hi) / binHz)));
      k1 = k0 + 1;
    }
    start[b] = k0; end[b] = k1;
  }
  return { start, end };
}

export class SpectrumAccumulator {
  step: number;
  private readonly nBands: number;
  private readonly maxColumns: number;
  private readonly sr: number;
  private readonly edges: number[];
  private readonly bStart: Int32Array;
  private readonly bEnd: Int32Array;
  private readonly sums: Float64Array;   // maxColumns * nBands, linear power
  private readonly counts: Float64Array; // frames per column
  private used = 0;
  // Frame assembly, reused across calls.
  private readonly win = hann(FRAME);
  private readonly re = new Float64Array(FRAME);
  private readonly im = new Float64Array(FRAME);
  private readonly pw = new Float64Array(FRAME / 2 + 1);
  private fill = 0;
  private frameT = 0;
  private expectT = -1;

  constructor(opts: { sampleRate?: number; bands?: number; lo?: number; hi?: number; step?: number; maxColumns?: number } = {}) {
    this.sr = opts.sampleRate ?? 8000;
    this.nBands = opts.bands ?? 24;
    this.step = opts.step ?? 2;
    this.maxColumns = opts.maxColumns ?? 1024;
    this.edges = bandEdges(this.nBands, opts.lo ?? 60, opts.hi ?? 4000);
    const r = bandRanges(this.edges, FRAME, this.sr);
    this.bStart = r.start; this.bEnd = r.end;
    this.sums = new Float64Array(this.maxColumns * this.nBands);
    this.counts = new Float64Array(this.maxColumns);
  }

  get columns(): number { return this.used; }

  push(t: number, samples: Float32Array): void {
    const n = samples.length;
    if (!n) return;
    if (this.fill > 0 && t - this.expectT > JUMP) this.fill = 0; // never mix audio across a jump
    this.expectT = t + n / this.sr;
    const { re, im, win } = this;
    for (let i = 0; i < n; i++) {
      if (this.fill === 0) this.frameT = t + i / this.sr;
      re[this.fill] = samples[i] * win[this.fill];
      im[this.fill] = 0;
      if (++this.fill === FRAME) { this.fill = 0; this.addFrame(); }
    }
  }

  /** FFT the assembled frame and add its band powers to the column at the frame centre. */
  private addFrame(): void {
    fft(this.re, this.im);
    const { pw, re, im, nBands } = this;
    for (let k = 0; k <= FRAME / 2; k++) pw[k] = re[k] * re[k] + im[k] * im[k];
    let col = Math.floor((this.frameT + FRAME / 2 / this.sr) / this.step);
    if (col < 0) col = 0;
    while (col >= this.maxColumns) { this.merge(); col = Math.floor(col / 2); }
    const base = col * nBands;
    for (let b = 0; b < nBands; b++) {
      let s = 0;
      for (let k = this.bStart[b]; k < this.bEnd[b]; k++) s += pw[k];
      this.sums[base + b] += s / (this.bEnd[b] - this.bStart[b]);
    }
    this.counts[col]++;
    if (col >= this.used) this.used = col + 1;
  }

  /** Merge adjacent column pairs in place and double the step. */
  private merge(): void {
    const { nBands, sums, counts } = this;
    const out = Math.ceil(this.used / 2);
    for (let j = 0; j < this.maxColumns; j++) {
      const a = 2 * j, b = a + 1;
      const dst = j * nBands;
      if (a < this.maxColumns) {
        // Sums are already count-weighted, so pairs just add.
        for (let k = 0; k < nBands; k++) {
          sums[dst + k] = sums[a * nBands + k] + (b < this.maxColumns ? sums[b * nBands + k] : 0);
        }
        counts[j] = counts[a] + (b < this.maxColumns ? counts[b] : 0);
      } else {
        for (let k = 0; k < nBands; k++) sums[dst + k] = 0;
        counts[j] = 0;
      }
    }
    this.used = out;
    this.step *= 2;
  }

  toJSON(): Spec {
    const db: number[][] = [];
    for (let c = 0; c < this.used; c++) {
      const cnt = this.counts[c];
      if (!cnt) { db.push([]); continue; }
      const row: number[] = new Array(this.nBands);
      for (let b = 0; b < this.nBands; b++) {
        row[b] = round(10 * Math.log10(this.sums[c * this.nBands + b] / cnt + 1e-12), 1);
      }
      db.push(row);
    }
    return { step: this.step, bands: this.edges.slice(), db };
  }
}

export class WaveAccumulator {
  step: number;
  private readonly sr: number;
  private readonly maxPoints: number;
  private readonly peaks: Float64Array;
  private readonly sq: Float64Array;   // sum of x^2
  private readonly cnt: Float64Array;  // samples per point
  private used = 0;

  constructor(opts: { sampleRate?: number; step?: number; maxPoints?: number } = {}) {
    this.sr = opts.sampleRate ?? 8000;
    this.step = opts.step ?? 0.25;
    this.maxPoints = opts.maxPoints ?? 4096;
    this.peaks = new Float64Array(this.maxPoints);
    this.sq = new Float64Array(this.maxPoints);
    this.cnt = new Float64Array(this.maxPoints);
  }

  push(t: number, samples: Float32Array): void {
    const n = samples.length;
    const s0 = Math.round(t * this.sr);
    let i = 0;
    while (i < n) {
      const spp = this.step * this.sr; // samples per point
      let p = Math.floor((s0 + i) / spp);
      if (p < 0) p = 0;
      if (p >= this.maxPoints) { this.merge(); continue; }
      const end = Math.min(n, Math.max(i + 1, Math.ceil((p + 1) * spp) - s0));
      let pk = this.peaks[p], sq = 0;
      for (let j = i; j < end; j++) {
        const x = samples[j], a = x < 0 ? -x : x;
        if (a > pk) pk = a;
        sq += x * x;
      }
      this.peaks[p] = pk; this.sq[p] += sq; this.cnt[p] += end - i;
      if (p >= this.used) this.used = p + 1;
      i = end;
    }
  }

  private merge(): void {
    const { peaks, sq, cnt, maxPoints } = this;
    for (let j = 0; j < maxPoints; j++) {
      const a = 2 * j, b = a + 1;
      if (a < maxPoints) {
        const hasB = b < maxPoints;
        peaks[j] = hasB ? Math.max(peaks[a], peaks[b]) : peaks[a];
        sq[j] = sq[a] + (hasB ? sq[b] : 0);
        cnt[j] = cnt[a] + (hasB ? cnt[b] : 0);
      } else { peaks[j] = 0; sq[j] = 0; cnt[j] = 0; }
    }
    this.used = Math.ceil(this.used / 2);
    this.step *= 2;
  }

  toJSON(): Wave {
    const peak: number[] = new Array(this.used), rms: number[] = new Array(this.used);
    for (let i = 0; i < this.used; i++) {
      peak[i] = round(this.peaks[i], 4);
      rms[i] = this.cnt[i] ? round(Math.sqrt(this.sq[i] / this.cnt[i]), 4) : 0;
    }
    return { step: this.step, peak, rms };
  }
}

/** Waveform (0.02 s steps) and spectrogram (0.04 s columns, 32 bands) of a short clip. */
export function clipVisual(samples: Float32Array, sampleRate = 8000): { wave: Wave; spec: Spec } {
  const secs = samples.length / sampleRate;
  const wa = new WaveAccumulator({ sampleRate, step: 0.02, maxPoints: Math.ceil(secs / 0.02) + 8 });
  const sa = new SpectrumAccumulator({ sampleRate, bands: 32, step: 0.04, maxColumns: Math.ceil(secs / 0.04) + 8 });
  wa.push(0, samples);
  sa.push(0, samples);
  return { wave: wa.toJSON(), spec: sa.toJSON() };
}

/** Parse a 16-bit PCM mono WAV as written by engine encodeWav. */
export function parseWav(buf: ArrayBuffer): { sampleRate: number; samples: Float32Array } {
  const v = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buf.byteLength < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('Not a WAV file');
  let sampleRate = 0, fmtOk = false;
  let o = 12;
  while (o + 8 <= buf.byteLength) {
    const id = tag(o), size = v.getUint32(o + 4, true), body = o + 8;
    if (id === 'fmt ') {
      if (size < 16 || body + 16 > buf.byteLength) throw new Error('Bad WAV fmt chunk');
      const format = v.getUint16(body, true), channels = v.getUint16(body + 2, true), bits = v.getUint16(body + 14, true);
      if (format !== 1 || channels !== 1 || bits !== 16) throw new Error('Unsupported WAV: need 16-bit PCM mono');
      sampleRate = v.getUint32(body + 4, true);
      fmtOk = true;
    } else if (id === 'data') {
      if (!fmtOk) throw new Error('WAV data chunk before fmt chunk');
      const len = Math.min(size, buf.byteLength - body) >> 1;
      const samples = new Float32Array(len);
      for (let i = 0; i < len; i++) samples[i] = v.getInt16(body + i * 2, true) / 32768;
      return { sampleRate, samples };
    }
    o = body + size + (size & 1); // chunks are word aligned
  }
  throw new Error('WAV has no data chunk');
}
