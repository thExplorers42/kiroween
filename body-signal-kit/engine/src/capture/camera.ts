import { CameraFrame, FrameSource, SensorError, mediaAvailable, toSensorError } from './types';

export interface CameraOptions {
  facing: 'environment' | 'user';
  /** Turn on the flashlight when the device supports it (fingertip mode). */
  torch?: boolean;
  /** Region of interest as fractions of the frame. Default: the whole frame. */
  roi?: { x: number; y: number; w: number; h: number };
  /** Grid used to reduce the ROI. Small on purpose: we only need means. */
  grid?: { w: number; h: number };
}

export interface CameraSource extends FrameSource<CameraFrame> {
  readonly video: HTMLVideoElement;
  torchSupported: boolean;
  setTorch(on: boolean): Promise<boolean>;
}

/**
 * Live camera capture. Frames never leave the device: each video frame is drawn
 * into a tiny offscreen canvas and reduced to mean R, G, B over the ROI.
 */
export function cameraSource(opts: CameraOptions): CameraSource {
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
  const grid = opts.grid ?? { w: 24, h: 18 };
  const canvas = document.createElement('canvas');
  canvas.width = grid.w; canvas.height = grid.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  let stream: MediaStream | null = null;
  let running = false;
  let t0 = 0;
  let handle = 0;

  const src: CameraSource = {
    kind: 'camera',
    video,
    torchSupported: false,
    async setTorch(on: boolean) {
      const track = stream?.getVideoTracks()[0];
      if (!track) return false;
      try {
        await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
        return true;
      } catch { return false; }
    },
    async start(push) {
      if (!mediaAvailable()) throw new SensorError(window.isSecureContext ? 'unavailable' : 'insecure', 'This browser cannot open the camera.');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: opts.facing }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        });
      } catch (e) { throw toSensorError(e, 'camera'); }
      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
      src.torchSupported = !!caps.torch;
      if (opts.torch && src.torchSupported) await src.setTorch(true);
      video.srcObject = stream;
      await video.play().catch(() => undefined);
      running = true; t0 = performance.now();
      const roi = opts.roi ?? { x: 0, y: 0, w: 1, h: 1 };

      const sample = () => {
        if (!running) return;
        const vw = video.videoWidth, vh = video.videoHeight;
        if (vw && vh) {
          ctx.drawImage(video, roi.x * vw, roi.y * vh, roi.w * vw, roi.h * vh, 0, 0, grid.w, grid.h);
          const d = ctx.getImageData(0, 0, grid.w, grid.h).data;
          push({ t: (performance.now() - t0) / 1000, ...reduceRgba(d) });
        }
        schedule();
      };
      const schedule = () => {
        const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
        handle = v.requestVideoFrameCallback ? v.requestVideoFrameCallback(sample) : requestAnimationFrame(sample);
      };
      schedule();
    },
    stop() {
      running = false;
      cancelAnimationFrame(handle);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null; video.srcObject = null;
    },
  };
  return src;
}

/** Mean colour and luma spread of an RGBA pixel buffer. Exported for tests. */
export function reduceRgba(d: Uint8ClampedArray | Uint8Array): { r: number; g: number; b: number; lumaStd: number } {
  let r = 0, g = 0, b = 0, l = 0, l2 = 0;
  const n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    r += d[i]; g += d[i + 1]; b += d[i + 2];
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    l += y; l2 += y * y;
  }
  const ml = l / n;
  return { r: r / n, g: g / n, b: b / n, lumaStd: Math.sqrt(Math.max(0, l2 / n - ml * ml)) };
}

/**
 * How well a fingertip seems to cover the lens (0..1). A covered, lit lens is
 * red-dominant, fairly bright and uniform.
 */
export function fingerCoverage(f: Pick<CameraFrame, 'r' | 'g' | 'b' | 'lumaStd'>): number {
  const redness = clamp01((f.r / Math.max(1, f.g) - 1.3) / 1.2);
  const bright = clamp01((f.r - 40) / 60);
  const uniform = clamp01(1 - (f.lumaStd - 12) / 25);
  return redness * bright * uniform;
}

function clamp01(x: number): number { return x < 0 ? 0 : x > 1 ? 1 : x; }
