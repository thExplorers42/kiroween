/** Chart look (morning side): a sleep-lab chart on graph paper, annotated in blue pen. */
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { TapeSummary } from '../app';
import type { PauseEvent } from '../detector';
import {
  clockAt, density, drawSpectrogram, hourTicks, levelPath, roughEllipse, roughLine, xAt,
} from '../draw/nightDraw';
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

/** Snoring minutes and possible pauses per clock hour, as bars with the numbers printed. */
export function HourBars({ s, width: W }: { s: TapeSummary; width: number }) {
  const bins = useMemo(() => hourlyBins(s), [s]);
  if (W <= 0 || !bins.length) return null;
  const n = Math.max(bins.length, 6), bw = Math.min(64, (W - 58) / n), H = 132, top = 18, ch = 70;
  const yMax = Math.max(15, Math.ceil(Math.max(0, ...bins.map((b) => b.snoreMinutes)) / 15) * 15);
  return (
    <svg class="hourbars" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Snoring minutes and possible breathing pauses for each hour: ${bins.map((b) => `${b.label} ${b.snoreMinutes} minutes, ${b.pauses} pauses`).join('; ')}.`}>
      <line x1={58} x2={58 + n * bw} y1={top + ch} y2={top + ch} stroke={INK} stroke-width="1.2" />
      <line x1={58} x2={58 + n * bw} y1={top} y2={top} stroke={GRID2} stroke-width="0.8" />
      <Label x={52} y={top + 4} t={`${yMax}m`} anchor="end" size={10.5} />
      <Label x={52} y={top + ch + 4} t="0" anchor="end" size={10.5} />
      <Label x={52} y={top + ch + 38} t="pauses" anchor="end" size={10.5} fill={PEN} />
      {bins.map((b, i) => {
        const h = (Math.min(b.snoreMinutes, yMax) / yMax) * ch, x = 58 + i * bw;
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
