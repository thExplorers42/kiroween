/**
 * The IR pass: a small software shader that turns sound energy into infrared
 * camera footage. It runs on a fixed low-resolution buffer (320 x 240 by
 * default), so its cost does not grow with screen size or device pixel ratio.
 *
 * Material laws (see .kiro/steering/design-system.md):
 * 1. Monochrome grey-green: luminance tinted towards green in the shadows.
 * 2. Hot white: loud sound clips to white and blooms (soft knee 0.55-0.85,
 *    a tight core plus a halo about 3x wider, screen blend).
 * 3. Sensor noise lives in the shadows: amplitude scales with (1 - luma)^2.
 * 4. Illuminator falloff: an elliptical vignette centred slightly above middle.
 */

export interface IrScene {
  /** Energy samples 0..1, oldest on the left, newest on the right. */
  energy: ArrayLike<number>;
  /** Frame number. Each seed gives the same noise, so frames are repeatable. */
  seed: number;
  /** Noise amplitude, 0..0.4. Default 0.18. */
  noise?: number;
  /** 0..1 day-mode white-out (the IR-cut filter switching). */
  whiteout?: number;
  /** Vertical centre of the sound band, 0..1. Default 0.56. */
  centre?: number;
  /** Illuminator strength, 0 (flat) .. 1. Default 1. */
  falloff?: number;
}

export interface IrBuffer {
  w: number;
  h: number;
  data: Uint8ClampedArray;
  /** Precomputed illuminator falloff per pixel. */
  vignette: Float32Array;
  /** Scratch: per-column smoothed energy. */
  cols: Float32Array;
  falloff: number;
}

export function createIrBuffer(w: number, h: number, falloff = 1): IrBuffer {
  const vignette = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1) - 0.5, v = y / (h - 1) - 0.44;
      const r = u * u * 1.5 + v * v * 2.1;
      vignette[y * w + x] = 1 - falloff * Math.min(1, r * 1.35) ** 1.2 * 0.92;
    }
  }
  return { w, h, data: new Uint8ClampedArray(w * h * 4), vignette, cols: new Float32Array(w), falloff };
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Seeded xorshift32, cheap enough to call per pixel. */
function noiseGen(seed: number) {
  let s = (seed * 2654435761) ^ 0x9e3779b9;
  if (s === 0) s = 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) / 4294967296) - 0.5;
  };
}

/** Render one frame into buf.data (RGBA). Pure apart from writing the buffer. */
export function renderIr(buf: IrBuffer, scene: IrScene): void {
  const { w, h, data, vignette, cols } = buf;
  const n = scene.energy.length;
  // 1. Sample energy per column with a short horizontal bleed (sensor smear).
  for (let x = 0; x < w; x++) {
    let acc = 0, wt = 0;
    for (let k = -2; k <= 2; k++) {
      const i = n ? Math.round(((x + k) / (w - 1)) * (n - 1)) : -1;
      const e = i >= 0 && i < n ? +scene.energy[i] || 0 : 0;
      const kw = 3 - Math.abs(k);
      acc += Math.min(1, Math.max(0, e)) * kw; wt += kw;
    }
    cols[x] = acc / wt;
  }
  const amp = scene.noise ?? 0.18;
  const white = scene.whiteout ?? 0;
  const cy = h * (scene.centre ?? 0.56);
  const rnd = noiseGen(scene.seed + 1);
  for (let x = 0; x < w; x++) {
    const e = cols[x];
    const sigma = 1.2 + e * h * 0.13;
    const core = 0.1 + e * 1.0;
    const halo = smoothstep(0.55, 0.85, core) * 0.5;
    const inv2s = 1 / (2 * sigma * sigma), inv2h = 1 / (2 * 9 * sigma * sigma);
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      const dy = y - cy;
      const base = core * Math.exp(-dy * dy * inv2s);
      const bloom = halo * Math.exp(-dy * dy * inv2h);
      // Screen blend of the halo over the core, then the illuminator.
      let l = 1 - (1 - base) * (1 - bloom);
      l = l * (0.32 + 0.78 * vignette[i]) + 0.035 * vignette[i];
      const shadow = 1 - Math.min(1, l);
      l += rnd() * amp * shadow * shadow;
      l = l + (1 - l) * white;
      l = l < 0 ? 0 : l > 1 ? 1 : l;
      const o = i * 4;
      // Grey-green tint: green channel leads, red and blue trail more in the shadows.
      data[o] = 255 * l * (0.8 + 0.18 * l);
      data[o + 1] = 255 * l;
      data[o + 2] = 255 * l * (0.78 + 0.18 * l);
      data[o + 3] = 255;
    }
  }
}

/** Map loudness above the room's noise floor (dB) to footage energy 0..1. */
export function dbToEnergy(db: number): number {
  return Math.min(1, Math.max(0, db / 44));
}

/** Resample the night's [t, dB] level track to `count` energy values over [from, to] seconds. */
export function levelWindow(level: [number, number][], from: number, to: number, count: number): Float32Array {
  const out = new Float32Array(count);
  if (!level.length || to <= from) return out;
  let j = 0;
  for (let k = 0; k < count; k++) {
    const t = from + ((k + 0.5) / count) * (to - from);
    while (j < level.length - 1 && level[j + 1][0] <= t) j++;
    const [t0, v0] = level[j];
    if (t < t0 || t < 0) { out[k] = 0; continue; }
    out[k] = t - t0 > 30 ? 0 : dbToEnergy(v0);
  }
  return out;
}
