/** Fixed-length ring buffer of audio with absolute sample positions, used to cut event clips. */
export class AudioRing {
  private buf: Float32Array;
  private total = 0;
  constructor(public readonly sampleRate: number, seconds: number) {
    this.buf = new Float32Array(Math.ceil(sampleRate * seconds));
  }
  push(samples: Float32Array): void {
    const n = this.buf.length;
    for (let i = 0; i < samples.length; i++) this.buf[(this.total + i) % n] = samples[i];
    this.total += samples.length;
  }
  /** Seconds of audio written so far. */
  get time(): number { return this.total / this.sampleRate; }
  /** Copy [start, end) seconds, clipped to what is still buffered. */
  slice(start: number, end: number): Float32Array {
    const n = this.buf.length;
    const a = Math.max(Math.floor(start * this.sampleRate), this.total - n, 0);
    const b = Math.min(Math.floor(end * this.sampleRate), this.total);
    const out = new Float32Array(Math.max(0, b - a));
    for (let i = 0; i < out.length; i++) out[i] = this.buf[(a + i) % n];
    return out;
  }
}

/** Encode mono float samples as a 16-bit PCM WAV blob. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  // Normalise quiet clips so they are audible, capped at +24 dB of gain.
  let peak = 0; for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  const gain = peak > 0 ? Math.min(0.9 / peak, 16) : 1;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] * gain));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}

/** Min/max envelope for drawing a waveform thumbnail. */
export function envelope(samples: Float32Array, buckets: number): Float32Array {
  const out = new Float32Array(buckets);
  const step = samples.length / buckets;
  let peak = 1e-9;
  for (let b = 0; b < buckets; b++) {
    let m = 0;
    for (let i = Math.floor(b * step); i < Math.floor((b + 1) * step); i++) m = Math.max(m, Math.abs(samples[i]));
    out[b] = m; peak = Math.max(peak, m);
  }
  for (let b = 0; b < buckets; b++) out[b] /= peak;
  return out;
}
