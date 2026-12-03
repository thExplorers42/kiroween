import { AudioBlock, FrameSource, SensorError, mediaAvailable, toSensorError } from './types';

export interface MicOptions {
  /** Pipeline sample rate. 8 kHz keeps snore energy (<2 kHz) and keeps clips small. */
  sampleRate?: number;
  /** Samples per block delivered to the pipeline. */
  blockSize?: number;
}

/**
 * The worklet low-passes at ~0.45 * target rate (two biquads), then decimates
 * with linear interpolation, and posts fixed-size blocks to the main thread.
 * It is inlined as a Blob so the engine has no extra asset to deploy.
 */
const WORKLET = `
class BskDownsampler extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = options.processorOptions;
    this.ratio = sampleRate / o.targetRate;
    this.size = o.blockSize;
    this.block = new Float32Array(this.size);
    this.fill = 0;
    this.pos = 0;
    this.prev = 0;
    const f0 = o.targetRate * 0.45;
    this.lp = [0.5411961, 1.306563].map(q => {
      const w = 2 * Math.PI * f0 / sampleRate, c = Math.cos(w), a = Math.sin(w) / (2 * q), a0 = 1 + a;
      return { b0: (1 - c) / 2 / a0, b1: (1 - c) / a0, b2: (1 - c) / 2 / a0, a1: -2 * c / a0, a2: (1 - a) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
    });
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      let x = ch[i];
      for (const s of this.lp) {
        const y = s.b0 * x + s.b1 * s.x1 + s.b2 * s.x2 - s.a1 * s.y1 - s.a2 * s.y2;
        s.x2 = s.x1; s.x1 = x; s.y2 = s.y1; s.y1 = y; x = y;
      }
      // pos is the fractional input index of the next output sample, relative to this sample.
      while (this.pos <= 1) {
        const v = this.prev + (x - this.prev) * this.pos;
        this.block[this.fill++] = v;
        if (this.fill === this.size) {
          // The buffer is transferred, which detaches it (length 0): size the next block from this.size.
          this.port.postMessage(this.block, [this.block.buffer]);
          this.block = new Float32Array(this.size);
          this.fill = 0;
        }
        this.pos += this.ratio;
      }
      this.pos -= 1;
      this.prev = x;
    }
    return true;
  }
}
registerProcessor('bsk-downsampler', BskDownsampler);
`;

export interface MicSource extends FrameSource<AudioBlock> {
  readonly sampleRate: number;
}

/** Live microphone capture. Audio stays in memory on the device. */
export function micSource(opts: MicOptions = {}): MicSource {
  const targetRate = opts.sampleRate ?? 8000;
  const blockSize = opts.blockSize ?? 800;
  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let node: AudioWorkletNode | null = null;
  let samplesOut = 0;

  return {
    kind: 'mic',
    sampleRate: targetRate,
    async start(push) {
      if (!mediaAvailable()) throw new SensorError(window.isSecureContext ? 'unavailable' : 'insecure', 'This browser cannot open the microphone.');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          // Phone voice processing would erase quiet breathing and pump levels; turn it off.
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
        });
      } catch (e) { throw toSensorError(e, 'microphone'); }
      ctx = new AudioContext();
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const srcNode = ctx.createMediaStreamSource(stream);
      node = new AudioWorkletNode(ctx, 'bsk-downsampler', { processorOptions: { targetRate, blockSize }, numberOfOutputs: 1 });
      node.port.onmessage = (e: MessageEvent<Float32Array>) => {
        const samples = e.data;
        push({ t: samplesOut / targetRate, samples, sampleRate: targetRate });
        samplesOut += samples.length;
      };
      srcNode.connect(node);
      // Keep the graph pulling without making a sound.
      const mute = ctx.createGain(); mute.gain.value = 0;
      node.connect(mute).connect(ctx.destination);
      if (ctx.state === 'suspended') await ctx.resume();
    },
    stop() {
      node?.port.close(); node?.disconnect();
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close();
      node = null; stream = null; ctx = null; samplesOut = 0;
    },
  };
}
