import { useEffect, useRef } from 'react';
import { echoOpacity } from '../lib/ladder';
import type { HauntTier } from '../lib/tier';

/** Fraction of a beat the cold echo trails the main trace. */
const ECHO_LAG = 0.18;
/** Samples per beat in the still frame. */
const STILL_BEAT = 150;

interface Props {
  bpm: number;
  /** 0 = far, 1 = here. Drives colour and amplitude. */
  level: number;
  calm: boolean;
  sound: boolean;
  label: string;
  tier: HauntTier;
  /** 0..1 from echoStrength(eta). Drawn only in the full tier. */
  echo: number;
  /** Draw one still frame and run no animation loop. */
  motionOff: boolean;
}

/** Shape of one beat, sampled over 0..1 of the beat period. */
function beat(x: number, amp: number): number {
  const g = (c: number, w: number, h: number) => h * Math.exp(-((x - c) ** 2) / (2 * w * w));
  return g(0.12, 0.025, 0.12) - g(0.27, 0.008, 0.18) + g(0.3, 0.011, amp) - g(0.335, 0.01, 0.32) + g(0.55, 0.05, 0.22);
}

let audio: AudioContext | null = null;
function thump(level: number) {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    for (const [dt, f, v] of [[0, 52, 0.5], [0.16, 46, 0.32]] as const) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.setValueAtTime(f + level * 10, t + dt);
      o.frequency.exponentialRampToValueAtTime(30, t + dt + 0.18);
      g.gain.setValueAtTime(0.0001, t + dt);
      g.gain.exponentialRampToValueAtTime(v * (0.4 + level * 0.6), t + dt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.22);
      o.connect(g).connect(audio.destination);
      o.start(t + dt);
      o.stop(t + dt + 0.25);
    }
  } catch {
    /* audio blocked */
  }
}

export function Heartbeat({ bpm, level, calm, sound, label, tier, echo, motionOff }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({ bpm, level, calm, sound, tier, echo });
  state.current = { bpm, level, calm, sound, tier, echo };
  // A still frame has to be redrawn when what it shows changes. The live loop reads state each frame.
  const stillKey = motionOff ? `${tier}:${Math.round(echo * 20)}:${Math.round(level * 20)}:${Math.round(bpm)}` : 'live';
  const still = useRef(motionOff);
  still.current = motionOff;

  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    // It is the only cold thing on screen, so the echo takes the --cold token.
    const cold = getComputedStyle(c).getPropertyValue('--cold').trim() || '#c7cdd1';
    let raf = 0;
    let phase = 0;
    let last = performance.now();
    let lastBeat = 0;
    const W = 600;
    // 3.2 s of trace across the canvas.
    const SPAN = 3.2;
    const buf = new Float32Array(W);
    let head = 0;
    let drawReady = false;

    const resize = () => {
      const r = c.getBoundingClientRect();
      c.width = Math.max(1, Math.round(r.width * devicePixelRatio));
      c.height = Math.max(1, Math.round(r.height * devicePixelRatio));
      // Resizing clears the canvas; a still trace has no next frame, so redraw it now.
      if (drawReady && still.current) draw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);

    const colour = () => {
      const s = state.current;
      // Your pulse is yours, so it is amber. It gets brighter, not redder, as It closes in.
      return s.level > 0.66 ? '#ffd27a' : '#ffad2e';
    };

    const draw = () => {
      const { width: w, height: h } = c;
      ctx.clearRect(0, 0, w, h);
      // grid
      ctx.strokeStyle = 'rgba(255,173,46,0.07)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 18 * devicePixelRatio) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      const { tier: tr, echo: ec } = state.current;
      if (tr === 'full' && ec > 0) {
        // The same signal, a fraction of a beat late, in --cold, with no glow.
        const perBeat = still.current ? STILL_BEAT : (W / SPAN) * (60 / state.current.bpm);
        const lag = Math.round(ECHO_LAG * perBeat);
        ctx.save();
        ctx.globalAlpha = echoOpacity(ec);
        ctx.strokeStyle = cold;
        ctx.lineWidth = 1.4 * devicePixelRatio;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        for (let i = 0; i < W; i++) {
          const v = buf[(head + i - lag + W * 2) % W];
          const x = (i / (W - 1)) * w;
          const y = h * 0.62 - v * h * 0.85;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }
      const col = colour();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6 * devicePixelRatio;
      ctx.shadowColor = col;
      ctx.shadowBlur = (state.current.calm ? 0 : 8) * devicePixelRatio;
      ctx.beginPath();
      for (let i = 0; i < W; i++) {
        const v = buf[(head + i) % W];
        const x = (i / (W - 1)) * w;
        const y = h * 0.62 - v * h * 0.85;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      // write head dot
      const v = buf[(head + W - 1) % W];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(w - 2 * devicePixelRatio, h * 0.62 - v * h * 0.85, 2.5 * devicePixelRatio, 0, Math.PI * 2);
      ctx.fill();
    };

    drawReady = true;
    if (still.current) {
      const amp = 0.5 + state.current.level * 0.5;
      for (let i = 0; i < W; i++) buf[i] = beat((i / STILL_BEAT) % 1, amp);
      draw();
      return () => ro.disconnect();
    }

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const s = state.current;
      const period = 60 / s.bpm;
      const n = Math.max(1, Math.round((dt / SPAN) * W));
      const amp = 0.45 + s.level * 0.55;
      for (let i = 0; i < n; i++) {
        phase += dt / n / period;
        if (phase >= 1) {
          phase -= 1;
          if (s.sound && !s.calm && now - lastBeat > 250) {
            lastBeat = now;
            thump(s.level);
          }
        }
        buf[head] = beat(phase, amp) + (s.calm ? 0 : (Math.random() - 0.5) * 0.015 * (1 + s.level * 2));
        head = (head + 1) % W;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [motionOff, stillKey]);

  return (
    <div className="heart" aria-hidden="true" title={label}>
      <canvas ref={ref} className="heart-canvas" aria-hidden="true" />
      <div className="heart-read">
        <span className="mono heart-bpm">{Math.round(bpm)}</span>
        <span className="heart-unit">bpm</span>
      </div>
    </div>
  );
}

/** Proximity in 0..1 from ETA in ms. A day and a half away is calm, an hour away is loud. */
export function proximity(etaMs: number, caught: boolean): number {
  if (caught) return 1;
  const h = etaMs / 3_600_000;
  return Math.max(0, Math.min(1, 1 - Math.log10(1 + h) / Math.log10(1 + 48)));
}

export function bpmFor(level: number, calm: boolean): number {
  return calm ? 58 + level * 8 : 58 + level * 92;
}
