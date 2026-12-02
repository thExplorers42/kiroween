/** A source of frames: a live sensor or a synthetic demo generator. */
export interface FrameSource<F> {
  readonly kind: 'camera' | 'mic' | 'demo';
  start(push: (frame: F) => void): Promise<void>;
  stop(): void;
}

/** One camera frame reduced to colour statistics over the region of interest. */
export interface CameraFrame {
  /** Seconds since the source started. */
  t: number;
  r: number; g: number; b: number;
  /** Standard deviation of luma across the ROI grid; low when a finger covers the lens. */
  lumaStd: number;
}

/** One block of mono audio at the pipeline sample rate. */
export interface AudioBlock {
  /** Seconds since the source started, at the first sample of the block. */
  t: number;
  samples: Float32Array;
  sampleRate: number;
}

export class SensorError extends Error {
  constructor(public code: 'denied' | 'unavailable' | 'insecure' | 'unknown', message: string) {
    super(message);
  }
}

export function toSensorError(e: unknown, what: string): SensorError {
  if (e instanceof SensorError) return e;
  const name = (e as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new SensorError('denied', `Permission to use the ${what} was not given.`);
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError') {
    return new SensorError('unavailable', `No usable ${what} was found, or another app is using it.`);
  }
  return new SensorError('unknown', `The ${what} could not start: ${(e as Error)?.message ?? e}`);
}

export function mediaAvailable(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}
