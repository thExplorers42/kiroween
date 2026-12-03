/** The whole night on one line: its waveform, snoring tinted, possible pauses marked, an hour ruler. */
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { TapeSummary } from '../app';
import { clockAt, hourTicks, wavePaths, xAt } from '../draw/nightDraw';
import type { SampleNight } from '../sample/sample';
import { at, headline, leadMoment, moments, nightOf, nightPictures, span, type Moment } from '../tape';
import { reducedMotion, useWidth } from '../ui';
import { Monitor } from './tape';
import { COPY } from '../copy';

let uid = 0;

export function NightTimeline({ s, list, selected, onSelect, height = 112, labels = true }: {
  s: TapeSummary; list: Moment[]; selected?: Moment | null; onSelect?: (m: Moment) => void; height?: number; labels?: boolean;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const id = useMemo(() => `tl${++uid}`, []);
  const { wave } = useMemo(() => nightPictures(s), [s]);
  const D = Math.max(1, s.duration);
  const top = labels ? 26 : 6, H = height, ruler = 26;
  const paths = useMemo(() => (W > 0 ? wavePaths(wave, { width: W, height: H, from: 0, to: D, gamma: 0.75, mirror: true, minPx: 1.5 }) : null), [wave, W, H, D]);
  const snoring = list.filter((m) => m.kind === 'snoring');
  const pauses = list.filter((m) => m.kind === 'pause');
  const short = D < 2 * 3600;
  const ticks = useMemo(() => (short
    ? [0, D / 4, D / 2, (3 * D) / 4, D].map((t) => ({ t, label: clockAt(s.clockStart, t, { seconds: D < 600 }) }))
    : hourTicks(s.clockStart, 0, D).map((k) => ({ t: k.t, label: W < 560 ? k.label : k.clock }))), [s, D, W]);

  const pick = (e: MouseEvent) => {
    if (!onSelect || !list.length) return;
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const x = e.clientX - r.left;
    const dist = (m: Moment) => {
      const x0 = xAt(m.start, W, 0, D), x1 = xAt(m.end, W, 0, D);
      return (x < x0 ? x0 - x : x > x1 ? x - x1 : 0) - (m.kind === 'pause' ? 10 : 0);
    };
    const best = list.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    onSelect(best);
  };

  let lastLabel = -1e9;
  const sel = selected ? { x0: xAt(selected.start, W, 0, D), x1: xAt(selected.end, W, 0, D) } : null;
  const aria = `The whole night, ${span(s)}: ${headline(s).lead} ${headline(s).pauses}${headline(s).tail}`;
  return (
    <div ref={ref} class={`tl ${onSelect ? 'tl--pick' : ''}`}>
      {W > 0 && paths && (
        <svg width={W} height={top + H + ruler} viewBox={`0 0 ${W} ${top + H + ruler}`} role="img" aria-label={aria} onClick={onSelect ? pick : undefined}>
          <defs>
            <clipPath id={`${id}s`}>
              {snoring.map((m) => { const x0 = xAt(m.start, W, 0, D); return <rect key={m.id} x={x0} y={0} width={Math.max(1, xAt(m.end, W, 0, D) - x0)} height={H} />; })}
            </clipPath>
          </defs>
          <g transform={`translate(0,${top})`}>
            <line x1={0} x2={W} y1={H / 2} y2={H / 2} class="tl__mid" />
            {(s.gaps ?? []).filter((g) => g.dur >= 30).map((g, i) => {
              const x0 = xAt(g.at, W, 0, D);
              return <rect key={i} class="tl__gap" x={x0} y={0} width={Math.max(2, xAt(g.at + g.dur, W, 0, D) - x0)} height={H} />;
            })}
            {sel && <rect class="tl__sel" x={sel.x0 - 3} y={-4} width={Math.max(6, sel.x1 - sel.x0 + 6)} height={H + 8} rx={4} />}
            <path d={paths.peak} class="tl__peak" />
            <path d={paths.rms} class="tl__rms" />
            <g clip-path={`url(#${id}s)`}>
              <path d={paths.peak} class="tl__snore" />
              <path d={paths.rms} class="tl__snore2" />
            </g>
            {pauses.map((m) => {
              const x = xAt(m.start + m.duration / 2, W, 0, D);
              return <g key={m.id} class="tl__pause"><line x1={x} x2={x} y1={-2} y2={H + 2} /><circle cx={x} cy={-2} r={3.5} /></g>;
            })}
          </g>
          {labels && pauses.map((m) => {
            const x = xAt(m.start + m.duration / 2, W, 0, D);
            if (x - lastLabel < 46) return null;
            lastLabel = x;
            const t = `${Math.round(m.duration)} s`, w = t.length * 8 + 12;
            const lx = Math.max(w / 2, Math.min(W - w / 2, x));
            return <g key={m.id} class="tl__lbl"><rect x={lx - w / 2} y={0} width={w} height={18} rx={9} /><text x={lx} y={13} text-anchor="middle">{t}</text></g>;
          })}
          <g transform={`translate(0,${top + H + 6})`} class="tl__ruler">
            {ticks.map((k, i) => {
              const x = xAt(k.t, W, 0, D);
              if (x < 16 || x > W - 16) return null;
              return <g key={i}><line x1={x} x2={x} y1={0} y2={5} /><text x={x} y={19} text-anchor="middle">{k.label}</text></g>;
            })}
          </g>
        </svg>
      )}
      {W === 0 && <div style={{ height: `${top + H + ruler}px` }} />}
    </div>
  );
}

/** The product shot on the first screen: an example morning, with its 03:12 clip playing silently. */
export function MorningShot({ sample, onOpen }: { sample: SampleNight; onOpen: () => void }) {
  const s = sample.tape.summary;
  const list = useMemo(() => moments(s), [s]);
  const lead = useMemo(() => leadMoment(list), [list]);
  const k = sample.keyClip;
  const len = k.end - k.start;
  const ph = useRef<HTMLDivElement>(null);
  const clockEl = useRef<HTMLSpanElement>(null);
  const quietEl = useRef<HTMLSpanElement>(null);
  const h = headline(s);

  useEffect(() => {
    const place = (t: number) => {
      const w = ph.current?.parentElement?.clientWidth ?? 0;
      if (ph.current) ph.current.style.transform = `translateX(${(t / len) * w}px)`;
      if (clockEl.current) clockEl.current.textContent = clockAt(s.clockStart, k.start + t);
      const inQ = t >= k.pause.start && t <= k.pause.end;
      if (quietEl.current) {
        quietEl.current.style.visibility = inQ ? 'visible' : 'hidden';
        if (inQ) quietEl.current.textContent = `QUIET ${Math.floor(t - k.pause.start)} S`;
      }
    };
    if (reducedMotion()) { place(k.pause.start + 19); return; }
    const LOOP = 11000;
    let raf = 0, t0 = performance.now();
    const tick = (now: number) => { place((((now - t0) % LOOP) / LOOP) * len); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { t0 = performance.now(); raf = requestAnimationFrame(tick); } };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); };
  }, [sample]);

  return (
    <figure class="shot">
      <button type="button" class="shot__hit" onClick={onOpen} aria-label="Open the recorded night" />
      <div class="shot__head">
        <span class="shot__k"><span class="sun" aria-hidden="true" />Good morning</span>
        <span class="shot__t mono">{nightOf(s, 'short')} · {span(s)}</span>
      </div>
      <p class="shot__h">{h.lead} <span class="amber">{h.pauses}</span>{h.tail}</p>
      <NightTimeline s={s} list={list} selected={lead} height={64} />
      <Monitor spec={k.spec} from={0} to={len} height={150} playRef={ph} class="shot__mon"
        osd={{
          tl: '▶ PLAY', tr: 'MIC 01',
          bl: <><span ref={quietEl} class="osd__blk" style={{ visibility: 'hidden' }} /><br /><span ref={clockEl}>{at(s, k.start)}</span></>,
          br: `${Math.round(len)} S`,
        }} />
      <figcaption class="shot__cap"><span class="amber mono">{lead ? at(s, lead.start) : ''}</span> {COPY.pauseTitle(Math.round(k.pause.duration))}</figcaption>
    </figure>
  );
}
