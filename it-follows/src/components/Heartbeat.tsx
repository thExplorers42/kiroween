import { useEffect, useRef } from 'react';

interface Props {
  bpm: number;
  /** 0 = far, 1 = here. Drives colour and amplitude. */
  level: number;
  calm: boolean;
  sound: boolean;
  label: string;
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

export function Heartbeat({ bpm, level, calm, sound, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const state = useRef({ bpm, level, calm, sound });
  state.current = { bpm, level, calm, sound };

  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let phase = 0;
    let last = performance.now();
    let lastBeat = 0;
    const W = 600;
    const buf = new Float32Array(W);
    let head = 0;

    const resize = () => {
      const r = c.getBoundingClientRect();
      c.width = Math.max(1, Math.round(r.width * devicePixelRatio));
      c.height = Math.max(1, Math.round(r.height * devicePixelRatio));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);

    const colour = () => {
      const s = state.current;
      if (s.calm) return '#9a93b5';
      return s.level > 0.66 ? '#ff4a3d' : s.level > 0.33 ? '#f08a4b' : '#d9d2c2';
    };

    const draw = () => {
      const { width: w, height: h } = c;
      ctx.clearRect(0, 0, w, h);
      // grid
      ctx.strokeStyle = 'rgba(232,226,212,0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 18 * devicePixelRatio) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      const col = colour();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6 * devicePixelRatio;
      ctx.shadowColor = col;
      ctx.shadowBlur = 8 * devicePixelRatio;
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

    if (reduce) {
      const amp = 0.5 + state.current.level * 0.5;
      for (let i = 0; i < W; i++) buf[i] = beat((i / 150) % 1, amp);
      draw();
      return () => ro.disconnect();
    }

    // 3.2 s of trace across the canvas.
    const SPAN = 3.2;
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
  }, []);

  return (
    <div className="heart" role="meter" aria-valuenow={Math.round(bpm)} aria-valuemin={40} aria-valuemax={160} aria-label={label}>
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
