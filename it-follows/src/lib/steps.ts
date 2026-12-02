/**
 * Step detection from DeviceMotion. Peak detection on the low-passed
 * acceleration magnitude with an adaptive threshold and a refractory window.
 * Good enough for a phone in a hand or pocket; the recorder falls back to
 * distance / stride when it sees too few steps.
 */
export class StepDetector {
  steps = 0;
  private smooth = 9.81;
  private mean = 9.81;
  private dev = 0.6;
  private lastPeak = 0;
  private rising = false;
  private prev = 9.81;
  samples = 0;

  push(ax: number, ay: number, az: number, t: number) {
    this.samples++;
    const mag = Math.sqrt(ax * ax + ay * ay + az * az);
    this.smooth += (mag - this.smooth) * 0.35;
    this.mean += (this.smooth - this.mean) * 0.02;
    this.dev += (Math.abs(this.smooth - this.mean) - this.dev) * 0.02;
    const thr = this.mean + Math.max(0.6, this.dev * 1.1);
    const v = this.smooth;
    if (v > this.prev) this.rising = true;
    else if (this.rising && this.prev > thr && t - this.lastPeak > 280 && t - this.lastPeak < 2500) {
      this.steps++;
      this.lastPeak = t;
      this.rising = false;
    } else if (this.rising && this.prev > thr) {
      // First peak after a pause: arm the window without counting.
      this.lastPeak = t;
      this.rising = false;
    }
    this.prev = v;
  }
}

export type MotionAccess = 'granted' | 'denied' | 'unavailable';

/** Must be called from a user gesture on iOS. */
export async function requestMotion(): Promise<MotionAccess> {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return 'unavailable';
  const DME = window.DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
  if (typeof DME.requestPermission === 'function') {
    try {
      return (await DME.requestPermission()) === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}
