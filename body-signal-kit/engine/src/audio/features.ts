import { fft, hann } from '../signal/fft';

export interface AudioFeatures {
  t: number;
  /** Frame loudness in dBFS. */
  db: number;
  /** Share of 50-4000 Hz energy that sits in 50-500 Hz (snores are low and buzzy). */
  lowRatio: number;
  /** Spectral centroid in Hz. */
  centroid: number;
  /** Normalised autocorrelation peak for 60-300 Hz pitch lags (0..1): voiced, buzzy sound. */
  periodicity: number;
}

/**
 * Frame-wise audio features. Uses the last `fftSize` samples for the spectrum
 * so each hop sees a stable window regardless of block size.
 */
export class FeatureExtractor {
  private ring: Float32Array;
  private write = 0;
  private filled = 0;
  private re: Float64Array; private im: Float64Array;
  constructor(public readonly sampleRate = 8000, public readonly fftSize = 1024) {
    this.ring = new Float32Array(fftSize);
    this.re = new Float64Array(fftSize); this.im = new Float64Array(fftSize);
  }

  /** Compute features for one hop of samples (typically 100 ms). */
  push(t: number, hop: Float32Array): AudioFeatures {
    for (let i = 0; i < hop.length; i++) { this.ring[this.write] = hop[i]; this.write = (this.write + 1) % this.fftSize; }
    this.filled = Math.min(this.fftSize, this.filled + hop.length);

    let sum = 0, mean = 0;
    for (let i = 0; i < hop.length; i++) mean += hop[i];
    mean /= hop.length || 1;
    for (let i = 0; i < hop.length; i++) { const v = hop[i] - mean; sum += v * v; }
    const rms = Math.sqrt(sum / (hop.length || 1));
    const db = 20 * Math.log10(rms + 1e-9);

    const n = this.fftSize, w = hann(n);
    for (let i = 0; i < n; i++) { this.re[i] = this.ring[(this.write + i) % n] * w[i]; this.im[i] = 0; }
    fft(this.re, this.im);
    const df = this.sampleRate / n;
    let low = 0, total = 0, cen = 0;
    const i50 = Math.ceil(50 / df), i500 = Math.floor(500 / df), iTop = Math.min(n / 2, Math.floor(4000 / df));
    for (let i = i50; i <= iTop; i++) {
      const p = this.re[i] * this.re[i] + this.im[i] * this.im[i];
      total += p; cen += p * i * df;
      if (i <= i500) low += p;
    }
    return {
      t, db,
      lowRatio: total > 0 ? low / total : 0,
      centroid: total > 0 ? cen / total : 0,
      periodicity: periodicity(hop, this.sampleRate, mean),
    };
  }

  reset(): void { this.ring.fill(0); this.write = 0; this.filled = 0; }
}

/** Max normalised autocorrelation for pitch 60-300 Hz. */
export function periodicity(x: Float32Array, sr: number, mean = 0): number {
  const minLag = Math.floor(sr / 300), maxLag = Math.min(Math.ceil(sr / 60), x.length >> 1);
  let e0 = 0;
  for (let i = 0; i < x.length; i++) e0 += (x[i] - mean) ** 2;
  if (e0 < 1e-12) return 0;
  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let s = 0, ea = 0, eb = 0;
    for (let i = 0; i + lag < x.length; i++) {
      const a = x[i] - mean, b = x[i + lag] - mean;
      s += a * b; ea += a * a; eb += b * b;
    }
    const r = s / Math.sqrt(ea * eb + 1e-12);
    if (r > best) best = r;
  }
  return best;
}
