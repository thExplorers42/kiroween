/**
 * The other heart, as sound: a soft low "lub-dub" made from two decaying sine
 * bursts. Off by default; created on a tap so browsers allow audio.
 */
export class Thump {
  private ctx: AudioContext | null = null;
  private enabled = false;

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on && !this.ctx) this.ctx = new AudioContext();
    if (on) void this.ctx?.resume();
  }

  beat(inStep: boolean): void {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.hit(now, inStep ? 58 : 52, 0.5);
    this.hit(now + 0.22, inStep ? 50 : 46, 0.3);
    if (inStep && 'vibrate' in navigator) navigator.vibrate?.(30);
  }

  close(): void { void this.ctx?.close(); this.ctx = null; }

  private hit(at: number, freq: number, gain: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); const g = ctx.createGain(); const lp = ctx.createBiquadFilter();
    o.type = 'sine'; o.frequency.setValueAtTime(freq * 1.6, at); o.frequency.exponentialRampToValueAtTime(freq, at + 0.06);
    lp.type = 'lowpass'; lp.frequency.value = 180;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
    o.connect(lp).connect(g).connect(ctx.destination);
    o.start(at); o.stop(at + 0.3);
  }
}
