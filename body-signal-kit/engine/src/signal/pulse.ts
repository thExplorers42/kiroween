import { bandpass, Cascade, Ema } from './filters';
import { UniformResampler } from './resample';
import { PeakDetector, median } from './peaks';
import { spectralPeak } from './fft';

export type QualityLabel = 'searching' | 'poor' | 'fair' | 'good';

export interface PulseOptions {
  /** Uniform processing rate in Hz. */
  fs?: number;
  /** Pass band in Hz: 0.7-3.5 Hz covers 42-210 bpm. */
  band?: [number, number];
  /** Seconds of history used for BPM and quality. */
  window?: number;
}

export interface PulseFrame {
  t: number;
  /** Band-passed, amplitude-normalised pulse wave (systolic peaks point up). Used for beat detection. */
  wave: number;
  /** Wider band (0.5-8 Hz) version for drawing: keeps the sharp upstroke and the dicrotic notch. */
  shape: number;
  /** A beat detected at this time, if any (detection lags by ~0.2 s). */
  beatAt: number | null;
  /** Beats per minute, or null while quality is too low to trust a number. */
  bpm: number | null;
  /** Unfiltered best guess, shown greyed out during warm-up. */
  bpmRaw: number | null;
  quality: number;
  label: QualityLabel;
  /** Plain-language reasons quality is limited, most important first. */
  hints: string[];
}

export interface PulseInput {
  t: number;
  /** Optical intensity (e.g. mean green). Lower = more blood in the tissue. */
  value: number;
  /** 0..1 confidence that the sensor is placed right (finger coverage, face in frame). */
  placement: number;
}

/**
 * Optical pulse estimator (PPG / rPPG). Pipeline:
 * resample to `fs` -> normalise by slow mean (AC/DC) -> invert -> band-pass ->
 * peak detection -> BPM from median inter-beat interval, cross-checked with the
 * spectral peak of the last `window` seconds. Quality blends placement, spectral
 * SNR, agreement of the two estimates and beat-to-beat regularity.
 */
export class PulseEstimator {
  readonly fs: number;
  private readonly band: [number, number];
  private readonly win: number;
  private resampler: UniformResampler;
  private filter: Cascade;
  private shapeFilter: Cascade;
  private shapeAmp = new Ema(0.05);
  private dc = new Ema(0.05);
  private peaks: PeakDetector;
  private hist: { t: number; v: number }[] = [];
  private beats: number[] = [];
  private placementEma = new Ema(0.1);
  private bpmSmooth = new Ema(0.25);
  private ampEma = new Ema(0.05);
  private lastSpectralAt = -Infinity;
  private spectral: { bpm: number; snr: number } | null = null;
  private latest: PulseFrame | null = null;
  private motionUntil = -Infinity;
  private lastRaw: number | null = null;

  constructor(opts: PulseOptions = {}) {
    this.fs = opts.fs ?? 30;
    this.band = opts.band ?? [0.7, 3.5];
    this.win = opts.window ?? 10;
    this.resampler = new UniformResampler(this.fs);
    this.filter = bandpass(this.fs, this.band[0], this.band[1]);
    this.shapeFilter = bandpass(this.fs, 0.5, Math.min(8, this.fs * 0.4));
    this.peaks = new PeakDetector({ fs: this.fs, refractory: 60 / 200, thresholdRatio: 0.35, window: 4 });
  }

  /** Push one raw reading. Returns frames at the uniform rate (0..n per call). */
  push(input: PulseInput): PulseFrame[] {
    const out: PulseFrame[] = [];
    const placement = this.placementEma.push(input.placement);
    // Big jumps in raw intensity mean the finger or phone moved.
    if (this.lastRaw !== null && this.dc.value) {
      const jump = Math.abs(input.value - this.lastRaw) / Math.max(1, this.dc.value);
      if (jump > 0.04) this.motionUntil = input.t + 1.5;
    }
    this.lastRaw = input.value;

    for (const s of this.resampler.push(input.t, input.value)) {
      const dc = this.dc.push(s.v);
      const ac = dc > 0 ? -(s.v - dc) / dc : 0;
      const y = this.filter.process(ac);
      const amp = this.ampEma.push(Math.abs(y)) || 1e-9;
      const wave = clamp(y / (amp * 2.5), -1.6, 1.6);
      const ys = this.shapeFilter.process(ac);
      const shape = clamp(ys / ((this.shapeAmp.push(Math.abs(ys)) || 1e-9) * 2.5), -1.6, 1.6);
      this.hist.push({ t: s.t, v: y });
      while (this.hist.length && this.hist[0].t < s.t - this.win) this.hist.shift();
      const pk = this.peaks.push(s.t, y);
      if (pk) {
        this.beats.push(pk.t);
        while (this.beats.length && this.beats[0] < s.t - this.win) this.beats.shift();
      }
      if (s.t - this.lastSpectralAt >= 1) this.updateSpectral(s.t);
      this.latest = this.compose(s.t, wave, shape, pk ? pk.t : null, placement);
      out.push(this.latest);
    }
    return out;
  }

  get current(): PulseFrame | null { return this.latest; }

  reset(): void {
    this.resampler.reset(); this.filter.reset(); this.shapeFilter.reset(); this.peaks.reset();
    this.shapeAmp = new Ema(0.05);
    this.dc = new Ema(0.05); this.ampEma = new Ema(0.05); this.bpmSmooth = new Ema(0.25);
    this.placementEma = new Ema(0.1);
    this.hist = []; this.beats = []; this.spectral = null; this.latest = null; this.lastRaw = null;
    this.lastSpectralAt = -Infinity; this.motionUntil = -Infinity;
  }

  private updateSpectral(t: number) {
    this.lastSpectralAt = t;
    if (this.hist.length < this.fs * 5) { this.spectral = null; return; }
    const sp = spectralPeak(this.hist.map((h) => h.v), this.fs, this.band[0], this.band[1], { preferFundamental: true });
    this.spectral = sp ? { bpm: sp.freq * 60, snr: sp.snr } : null;
    // Let the expected beat interval set the peak spacing: about 60% of one beat.
    const ibi = sp && sp.snr > 2.5 ? 60 / (sp.freq * 60) : 0.5;
    this.peaks.setRefractory(Math.min(0.75, Math.max(0.28, ibi * 0.6)));
  }

  private compose(t: number, wave: number, shape: number, beatAt: number | null, placement: number): PulseFrame {
    const hints: string[] = [];
    const ibis: number[] = [];
    for (let i = 1; i < this.beats.length; i++) ibis.push(this.beats[i] - this.beats[i - 1]);
    // Drop implausible intervals (missed or doubled beats) before taking the median.
    const ibiMed = median(ibis);
    const clean = ibis.filter((x) => x > ibiMed * 0.6 && x < ibiMed * 1.6);
    const peakBpm = clean.length >= 3 ? 60 / median(clean) : null;
    const spec = this.spectral;
    const warm = this.hist.length >= this.fs * 6;

    let cv = 1;
    if (clean.length >= 3) {
      const m = clean.reduce((a, b) => a + b, 0) / clean.length;
      cv = Math.sqrt(clean.reduce((a, b) => a + (b - m) ** 2, 0) / clean.length) / m;
    }
    const qPlace = clamp01((placement - 0.2) / 0.6);
    const qSnr = spec ? clamp01((spec.snr - 2) / 8) : 0;
    const agree = peakBpm && spec ? Math.abs(peakBpm - spec.bpm) : Infinity;
    const qAgree = clamp01(1 - (agree - 4) / 12);
    const qReg = clamp01(1 - (cv - 0.08) / 0.25);
    const motion = t < this.motionUntil;
    let quality = warm ? qPlace * (0.4 * qSnr + 0.35 * qAgree + 0.25 * qReg) : 0;
    if (motion) quality *= 0.4;
    quality = clamp01(quality * 1.25);
    // Two estimators that disagree means we do not know the rate. Never show a number then.
    if (!peakBpm || !spec || agree > 10) quality = Math.min(quality, 0.35);

    if (placement < 0.35) hints.push('Cover the lens and light fully');
    if (motion) hints.push('Hold still');
    if (warm && qSnr < 0.3 && placement >= 0.35) hints.push('Signal is faint: press lightly, not hard');
    if (warm && qAgree < 0.4 && !motion) hints.push('Rhythm unclear: keep holding');
    if (!warm) hints.push('Reading your pulse');

    const label: QualityLabel = !warm ? 'searching' : quality >= 0.65 ? 'good' : quality >= 0.4 ? 'fair' : 'poor';
    const best = peakBpm && spec && agree < 8 ? (peakBpm + spec.bpm) / 2 : peakBpm ?? spec?.bpm ?? null;
    let bpm: number | null = null;
    if (best && (label === 'good' || label === 'fair')) bpm = this.bpmSmooth.push(best);
    return { t, wave, shape, beatAt, bpm: bpm === null ? null : Math.round(bpm), bpmRaw: best ? Math.round(best) : null, quality, label, hints };
  }
}

function clamp(x: number, a: number, b: number): number { return x < a ? a : x > b ? b : x; }
function clamp01(x: number): number { return clamp(x, 0, 1); }
