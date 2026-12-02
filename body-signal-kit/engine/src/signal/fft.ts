/** In-place iterative radix-2 FFT. re/im lengths must be equal powers of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

export function nextPow2(n: number): number { let p = 1; while (p < n) p <<= 1; return p; }

const hannCache = new Map<number, Float64Array>();
export function hann(n: number): Float64Array {
  let w = hannCache.get(n);
  if (!w) {
    w = new Float64Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    hannCache.set(n, w);
  }
  return w;
}

/** Power spectrum of a real signal (Hann window, zero padded to `size`). Returns bins 0..size/2. */
export function powerSpectrum(xs: ArrayLike<number>, size = nextPow2(xs.length)): Float64Array {
  const re = new Float64Array(size), im = new Float64Array(size);
  const w = hann(xs.length);
  let mean = 0; for (let i = 0; i < xs.length; i++) mean += xs[i]; mean /= xs.length || 1;
  for (let i = 0; i < xs.length; i++) re[i] = (xs[i] - mean) * w[i];
  fft(re, im);
  const out = new Float64Array(size / 2 + 1);
  for (let i = 0; i <= size / 2; i++) out[i] = re[i] * re[i] + im[i] * im[i];
  return out;
}

export interface SpectralPeak {
  /** Peak frequency in Hz (parabolic interpolation). */
  freq: number;
  /** Peak power divided by the mean power of the rest of the band. */
  snr: number;
}

/** Strongest spectral peak between lo and hi Hz. */
export function spectralPeak(
  xs: ArrayLike<number>, fs: number, lo: number, hi: number,
  opts: { size?: number; preferFundamental?: boolean } = {},
): SpectralPeak | null {
  const size = opts.size;
  if (xs.length < 8) return null;
  const n = size ?? Math.max(nextPow2(xs.length) * 4, 1024);
  const p = powerSpectrum(xs, n);
  const df = fs / n;
  const i0 = Math.max(1, Math.ceil(lo / df)), i1 = Math.min(p.length - 2, Math.floor(hi / df));
  if (i1 <= i0) return null;
  let best = i0;
  for (let i = i0; i <= i1; i++) if (p[i] > p[best]) best = i;
  if (opts.preferFundamental) {
    // Sharp pulse waves put a lot of power in harmonics. If there is a clear
    // local maximum at 1/2 or 1/3 of the peak frequency, that is the real rate.
    for (const div of [3, 2]) {
      const c = Math.round(best / div);
      if (c < i0) continue;
      let m = c;
      for (let i = Math.max(i0, c - 3); i <= Math.min(i1, c + 3); i++) if (p[i] > p[m]) m = i;
      const isLocalMax = p[m] >= p[m - 1] && p[m] >= p[m + 1];
      if (isLocalMax && p[m] >= 0.2 * p[best]) { best = m; break; }
    }
  }
  // Parabolic interpolation around the peak bin.
  const a = p[best - 1], b = p[best], c = p[best + 1];
  const denom = a - 2 * b + c;
  const off = denom === 0 ? 0 : 0.5 * (a - c) / denom;
  // SNR: peak (+/- 2 bins of main lobe, scaled for zero padding) vs. the rest of the band.
  const lobe = Math.max(2, Math.round((4 * n) / (xs.length * 2)));
  let sig = 0, noise = 0, nn = 0;
  for (let i = i0; i <= i1; i++) {
    if (Math.abs(i - best) <= lobe) sig += p[i];
    else { noise += p[i]; nn++; }
    // Harmonic at 2f also counts as signal for pulse waves.
  }
  const noiseMean = nn ? noise / nn : 1e-12;
  const sigMean = sig / (2 * lobe + 1);
  return { freq: (best + off) * df, snr: sigMean / (noiseMean || 1e-12) };
}
