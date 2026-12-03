/** Chart look (morning side): a sleep-lab chart on graph paper, annotated in blue pen. */
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { TapeSummary } from '../app';
import type { PauseEvent } from '../detector';
import {
  bracketPath, clockAt, density, drawSpectrogram, hourTicks, levelPath, roughEllipse, roughLine,
  wavePaths, xAt,
} from '../draw/nightDraw';
import type { ClipMedia } from '../night/clips';
import { hourlyBins } from '../report/hourly';
import { nightPictures } from '../tape';

const INK = '#161616', INK2 = '#545454', GRID = '#efdcd3', GRID2 = '#e2bfb2', PEN = '#1f3fbf', PAPER = '#fbfaf6';
let uid = 0;

/** Chart paper: a fine grid with every fifth line darker. */
function Paper({ x, y, w, h, step }: { x: number; y: number; w: number; h: number; step: number }) {
  const id = useMemo(() => `paper${++uid}`, []);
  const big = step * 5;
  return (
    <>
      <defs>
        <pattern id={id} width={big} height={big} patternUnits="userSpaceOnUse" x={x} y={y}>
          {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${i * step} 0V${big}M0 ${i * step}H${big}`} stroke={i ? GRID : GRID2} stroke-width={i ? 0.6 : 1} fill="none" />)}
        </pattern>
      </defs>
      <rect x={x} y={y} width={w} height={h} fill={PAPER} />
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id})`} />
    </>
  );
}

const Label = ({ x, y, t, anchor = 'start', size = 11.5, fill = INK2 }: { x: number; y: number; t: string; anchor?: string; size?: number; fill?: string }) =>
  <text x={x} y={y} text-anchor={anchor} font-size={size} fill={fill}>{t}</text>;
const Pen = ({ x, y, t, anchor = 'start', size = 13 }: { x: number; y: number; t: string; anchor?: string; size?: number }) =>
  <text class="pen" x={x} y={y} text-anchor={anchor} font-size={size} fill={PEN}>{t}</text>;

export type Row = { name: string; kind: 'spec' | 'level' | 'snores' | 'pauses'; h: number };

/** Channels stacked on one time axis, like a sleep-lab viewer, with pen marks on each possible pause. */
export function NightChart({ s, width: W, rows, circle = 0, step = 8, lab = 84 }: { s: TapeSummary; width: number; rows: Row[]; circle?: number; step?: number; lab?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const D = Math.max(1, s.duration);
  const { spec } = useMemo(() => nightPictures(s), [s]);
  const pauses = useMemo(() => s.entries.filter((e) => e.event.kind === 'pause').map((e) => e.event as PauseEvent), [s]);
  const events = useMemo(() => s.entries.map((e) => e.event), [s]);
  const key = pauses.reduce<PauseEvent | null>((a, p) => (!a || p.duration > a.duration ? p : a), null);
  const CW = W - lab;
  let H = 0;
  const placed = rows.map((r) => { const y = H; H += r.h + 10; return { r, y }; });
  H += 24;
  const specRow = placed.find((p) => p.r.kind === 'spec');
  useEffect(() => {
    if (cv.current && specRow && CW > 0) drawSpectrogram(cv.current, spec, { from: 0, to: D, width: CW, height: specRow.r.h, palette: 'graphite', lo: spec === s.spec ? -25 : undefined, hi: spec === s.spec ? -8 : undefined });
  }, [spec, CW, specRow?.r.h]);
  if (CW <= 0) return null;
  const ticks = hourTicks(s.clockStart, 0, D);
  const short = D < 2 * 3600;
  const axis = short ? [0, D / 3, (2 * D) / 3, D].map((t) => ({ t, label: clockAt(s.clockStart, t, { seconds: D < 600 }) })) : ticks.map((k) => ({ t: k.t, label: CW < 600 ? k.label : k.clock }));
  // Keep pen labels from piling up when pauses are close together.
  let lastLabelX = -1e9;
  const aria = `Chart of the night: ${rows.map((r) => r.name.toLowerCase()).join(', ')}, with ${pauses.length} possible breathing pauses marked in pen.`;
  return (
    <div class="chart" style={{ width: `${W}px` }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={aria}>
        <Paper x={lab} y={0} w={CW} h={H - 24} step={step} />
        {placed.map(({ r, y }) => (
          <g key={r.name}>
            <Label x={0} y={y + r.h / 2 + 4} t={r.name} fill={INK} />
            <line x1={lab} x2={W} y1={y + r.h + 5} y2={y + r.h + 5} stroke={GRID2} stroke-width="0.8" />
            {r.kind === 'level' && <path d={levelPath(s.level, { width: CW, height: r.h, from: 0, to: D, max: 45 })} transform={`translate(${lab},${y})`} stroke={INK} stroke-width="1" fill="none" />}
            {r.kind === 'snores' && (() => {
              const bins = Math.max(1, Math.round(CW / 2)), d = density(events, { kind: 'snore', from: 0, to: D, bins }), mx = Math.max(1, ...d);
              return d.map((v, i) => v ? <rect key={i} x={lab + i * 2} y={y + 2} width={1.4} height={r.h - 4} fill={INK} opacity={(0.25 + 0.75 * v / mx).toFixed(2)} /> : null);
            })()}
            {r.kind === 'pauses' && pauses.map((p, i) => {
              const x = lab + xAt(p.start + p.duration / 2, CW, 0, D), isKey = p === key;
              const right = x < lab + CW * 0.6;
              const txt = `${Math.round(p.duration)} s${isKey ? ', gasp' : ''}`;
              const showText = Math.abs(x - lastLabelX) > 56 || isKey;
              if (showText) lastLabelX = x;
              return (
                <g key={i}>
                  <path d={roughLine(x, y + 2, x, y + r.h - 2, { seed: 7 + i, wobble: 1 })} stroke={PEN} stroke-width="1.6" fill="none" stroke-linecap="round" />
                  {showText && <Pen x={x + (right ? 6 : -6)} y={y + r.h / 2 + 5} t={txt} anchor={right ? 'start' : 'end'} />}
                </g>
              );
            })}
          </g>
        ))}
        {circle > 0 && key && (() => {
          const kx = lab + xAt(key.start + key.duration / 2, CW, 0, D), top = placed[0].y, bot = placed[circle - 1].y + placed[circle - 1].r.h;
          return <path d={roughEllipse(kx, (top + bot) / 2, 13, (bot - top) / 2 - 4, { seed: 31, wobble: 1.6 })} stroke={PEN} stroke-width="1.7" fill="none" stroke-linecap="round" />;
        })()}
        {axis.map((k, i) => {
          const x = lab + xAt(k.t, CW, 0, D);
          if (x > W - 12 || (short && x > W - 30 && i !== axis.length - 1)) return null;
          return <g key={i}><line x1={x} x2={x} y1={H - 24} y2={H - 19} stroke={INK} /><Label x={Math.min(x, W - 24)} y={H - 6} t={k.label} anchor="middle" /></g>;
        })}
      </svg>
      {specRow && <canvas ref={cv} class="chart__spec" aria-hidden="true" style={{ left: `${lab}px`, top: `${specRow.y}px` }} />}
    </div>
  );
}

/** The longest quiet, zoomed: spectrum over waveform on chart paper, the pause measured in pen. */
export function ZoomChart({ s, clip, width: W, height: H, playhead }: { s: TapeSummary; clip: ClipMedia; width: number; height: number; playhead?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const len = clip.end - clip.start;
  const top = 30, specH = Math.round(H * 0.42), waveH = H - specH - 64;
  useEffect(() => { if (cv.current && W > 0) drawSpectrogram(cv.current, clip.spec, { from: 0, to: len, width: W, height: specH, palette: 'graphite' }); }, [clip, W, specH]);
  const w = useMemo(() => wavePaths(clip.wave, { width: W, height: waveH, gamma: 0.5, minPx: 1 }), [clip, W, waveH]);
  if (W <= 0) return null;
  const p = clip.pause;
  const ay = top + specH + waveH + 8;
  const x0 = p ? xAt(p.start, W, 0, len) : 0, x1 = p ? xAt(p.end, W, 0, len) : 0;
  const gx = p ? xAt(Math.min(len, p.end + 0.6), W, 0, len) : 0;
  const lbl = p ? `${p.duration} s of quiet` : '';
  const lw = lbl.length * 7.6 + 18;
  const stepS = len > 40 ? 10 : 5;
  const marks: number[] = [];
  for (let t = Math.ceil(clip.start / stepS) * stepS; t < clip.end; t += stepS) marks.push(t);
  return (
    <div class="chart" style={{ width: `${W}px` }}>
      <svg width={W} height={ay + 24} viewBox={`0 0 ${W} ${ay + 24}`} role="img" aria-label={p ? `Clip at ${clockAt(s.clockStart, clip.start)}: ${p.duration} seconds of quiet, then a gasp` : 'Clip'}>
        <Paper x={0} y={top} w={W} h={specH + waveH + 8} step={8} />
        <path d={w.peak} fill={INK} transform={`translate(0,${top + specH + 8})`} />
        {p && <>
          <path d={bracketPath(x0, x1, 14, 6)} stroke={PEN} stroke-width="1.4" fill="none" />
          <rect x={(x0 + x1) / 2 - lw / 2} y={2} width={lw} height={22} fill={PAPER} />
          <Pen x={(x0 + x1) / 2} y={19} t={lbl} anchor="middle" size={16} />
          <path d={roughEllipse(gx, top + specH / 2, 18, specH / 2 + 4, { seed: 4 })} stroke={PEN} stroke-width="1.6" fill="none" />
          <rect x={gx - 66} y={top + specH / 2 - 11} width={42} height={20} fill={PAPER} />
          <Pen x={gx - 26} y={top + specH / 2 + 5} t="gasp" anchor="end" size={15} />
        </>}
        {playhead != null && <line x1={xAt(playhead, W, 0, len)} x2={xAt(playhead, W, 0, len)} y1={top} y2={ay} stroke={INK} stroke-width="1.5" />}
        {marks.map((t) => {
          const x = xAt(t - clip.start, W, 0, len);
          if (x < 28 || x > W - 28) return null;
          return <g key={t}><line x1={x} x2={x} y1={ay} y2={ay + 5} stroke={INK} /><Label x={x} y={ay + 18} t={clockAt(s.clockStart, t)} anchor="middle" size={11} /></g>;
        })}
      </svg>
      <canvas ref={cv} class="chart__spec" aria-hidden="true" style={{ left: '0px', top: `${top}px` }} />
    </div>
  );
}

/** Snoring minutes and possible pauses per clock hour, as bars with the numbers printed. */
export function HourBars({ s, width: W }: { s: TapeSummary; width: number }) {
  const bins = useMemo(() => hourlyBins(s), [s]);
  if (W <= 0 || !bins.length) return null;
  const n = Math.max(bins.length, 6), bw = Math.min(64, (W - 40) / n), H = 132, top = 18, ch = 70;
  const yMax = Math.max(15, Math.ceil(Math.max(0, ...bins.map((b) => b.snoreMinutes)) / 15) * 15);
  return (
    <svg class="hourbars" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Snoring minutes and possible breathing pauses for each hour: ${bins.map((b) => `${b.label} ${b.snoreMinutes} minutes, ${b.pauses} pauses`).join('; ')}.`}>
      <line x1={40} x2={40 + n * bw} y1={top + ch} y2={top + ch} stroke={INK} stroke-width="1.2" />
      <line x1={40} x2={40 + n * bw} y1={top} y2={top} stroke={GRID2} stroke-width="0.8" />
      <Label x={34} y={top + 4} t={`${yMax}m`} anchor="end" size={10.5} />
      <Label x={34} y={top + ch + 4} t="0" anchor="end" size={10.5} />
      <Label x={34} y={top + ch + 38} t="pauses" anchor="end" size={10.5} fill={PEN} />
      {bins.map((b, i) => {
        const h = (Math.min(b.snoreMinutes, yMax) / yMax) * ch, x = 40 + i * bw;
        return (
          <g key={b.start}>
            <rect x={x + bw * 0.22} y={top + ch - h} width={bw * 0.56} height={Math.max(h, b.snoreMinutes ? 1 : 0)} fill={INK} />
            {b.snoreMinutes > 0 && <Label x={x + bw / 2} y={top + ch - h - 4} t={String(b.snoreMinutes)} anchor="middle" size={10.5} fill={INK} />}
            <Label x={x + bw / 2} y={top + ch + 16} t={b.label.slice(0, 2)} anchor="middle" size={11} />
            <Pen x={x + bw / 2} y={top + ch + 38} t={b.pauses ? String(b.pauses) : '·'} anchor="middle" size={14} />
          </g>
        );
      })}
    </svg>
  );
}
