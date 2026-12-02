/* From The House Spirit (MIT). Supply your own getMic() that returns a shared microphone stream. */
declare function getMic(): Promise<MediaStream | null>;

/**
 * Energy-based voice activity counter. Samples the mic level ten times a second, tracks the room's
 * noise floor, and counts frames that rise clearly above it in the speech band. Every minute it
 * reports seconds of activity. No audio is kept: each frame is reduced to one number and dropped.
 */
export class VoiceActivity {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private flush: ReturnType<typeof setInterval> | null = null;
  private floor = 0.01;
  private activeFrames = 0;
  muted = false;
  level = 0;

  constructor(private onMinute: (seconds: number) => void, private onLevel?: (level: number, active: boolean) => void) {}

  async start(): Promise<boolean> {
    const stream = await getMic();
    if (!stream) return false;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => {});
    const src = this.ctx.createMediaStreamSource(stream);
    const band = this.ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 900; // centre of the speech band
    band.Q.value = 0.7;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    src.connect(band).connect(this.analyser);
    const buf = new Float32Array(this.analyser.fftSize);
    this.timer = setInterval(() => {
      if (!this.analyser) return;
      this.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      // Floor falls fast and rises slowly, so steady noise (fridge, fan) becomes the baseline.
      this.floor = rms < this.floor ? rms * 0.5 + this.floor * 0.5 : this.floor * 0.995 + rms * 0.005;
      const active = !this.muted && rms > Math.max(0.006, this.floor * 3);
      if (active) this.activeFrames++;
      this.level = rms;
      this.onLevel?.(Math.min(1, rms * 12), active);
    }, 100);
    this.flush = setInterval(() => this.report(), 60_000);
    return true;
  }

  /** Report now (used by the demo button and on page hide). */
  report() {
    const seconds = Math.round(this.activeFrames / 10);
    this.activeFrames = 0;
    if (seconds > 0) this.onMinute(Math.min(60, seconds));
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    if (this.flush) clearInterval(this.flush);
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.analyser = null;
  }
}
