/** Tape look (night side): the night drawn from its own sound as infrared-style footage. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { LocalStore } from '@bsk/engine';
import type { Tape, TapeSummary } from '../app';
import { bracketPath, clockAt, drawSpectrogram, hourTicks, wavePaths, xAt, type Spec, type Wave } from '../draw/nightDraw';
import { loadClip, type ClipMedia } from '../night/clips';
import { at, counter, momentDetail, momentTitle, nightPictures, vhsDate, type Moment } from '../tape';
import { PlayIcon, reducedMotion, useWidth } from '../ui';

const TEXT = '#e4e9e2', MUTED = '#9ba59c', AMBER = '#ecd27a';

// ------------------------------------------------------------------ the monitor
export interface Osd { tl?: ComponentChildren; tr?: ComponentChildren; bl?: ComponentChildren; br?: ComponentChildren }

/** A spectrogram drawn as night footage, with a burned-in display in the corners. */
export function Monitor(props: {
  spec: Spec; from: number; to: number; height: number; osd?: Osd; lo?: number; hi?: number;
  marks?: { start: number; end: number }[]; playhead?: number | null; playRef?: preact.RefObject<HTMLDivElement>;
  onPick?: (t: number) => void; class?: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const cv = useRef<HTMLCanvasElement>(null);
  const { spec, from, to, height, lo, hi } = props;
  useEffect(() => {
    if (!w || !cv.current) return;
    drawSpectrogram(cv.current, spec, { from, to, width: w, height, palette: 'ir', lo, hi });
  }, [spec, from, to, w, height, lo, hi]);
  const o = props.osd ?? {};
  return (
    <div ref={ref} class={`mon ${props.class ?? ''} ${props.onPick ? 'mon--pick' : ''}`} style={{ height: `${height}px` }}
      onClick={props.onPick ? (e) => {
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        props.onPick!(from + ((e.clientX - r.left) / r.width) * (to - from));
      } : undefined}>
      <canvas ref={cv} aria-hidden="true" />
      {w > 0 && props.marks?.map((m, i) => {
        const x0 = xAt(m.start, w, from, to), x1 = xAt(m.end, w, from, to);
        return <i key={i} class="mon__mark" style={{ left: `${x0}px`, width: `${Math.max(3, x1 - x0)}px` }} />;
      })}
      {(props.playhead != null || props.playRef) && (
        <div ref={props.playRef} class="mon__ph" style={props.playhead != null && w ? { transform: `translateX(${xAt(props.playhead, w, from, to)}px)` } : undefined} />
      )}
      {o.tl && <div class="osd osd--tl" aria-hidden="true">{o.tl}</div>}
      {o.tr && <div class="osd osd--tr" aria-hidden="true">{o.tr}</div>}
      {o.bl && <div class="osd osd--bl" aria-hidden="true">{o.bl}</div>}
      {o.br && <div class="osd osd--br" aria-hidden="true">{o.br}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ hero: one line per hour
/**
 * The first-screen picture: a whole night, one line per clock hour, possible pauses boxed.
 * A playhead plays through the night and stops briefly on each pause.
 */
export function HourRaster({ s, height }: { s: TapeSummary; height: number }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const { spec } = useMemo(() => nightPictures(s), [s]);
  const pauses = useMemo(() => s.entries.filter((e) => e.event.kind === 'pause').map((e) => e.event), [s]);
  const desktop = W >= 520;
  const padT = 40, padB = 40, lab = desktop ? 46 : 36;
  const first = (() => { const d = new Date(s.clockStart); d.setMinutes(0, 0, 0); return (d.getTime() - s.clockStart) / 1000; })();
  const rows: number[] = [];
  for (let t = first; t < s.duration; t += 3600) rows.push(t);
  const rh = (height - padT - padB) / Math.max(1, rows.length), gap = desktop ? 6 : 4, RW = Math.max(10, W - lab - 12);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const ph = useRef<HTMLDivElement>(null);
  const clockEl = useRef<HTMLSpanElement>(null);
  const counterEl = useRef<HTMLSpanElement>(null);
  const quietEl = useRef<HTMLSpanElement>(null);
  const boxes = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (!W) return;
    rows.forEach((hs, i) => {
      const cv = canvases.current[i];
      const a = Math.max(0, hs), b = Math.min(s.duration, hs + 3600);
      if (cv && b > a) drawSpectrogram(cv, spec, { from: a, to: b, width: ((b - a) / 3600) * RW, height: rh - gap, palette: 'ir', lo: -56, hi: -9 });
    });
  }, [W, spec, height]);

  // The playhead: 28 s for the whole night, holding 1.8 s on each possible pause.
  useEffect(() => {
    if (!W) return;
    const key = pauses.reduce<typeof pauses[number] | null>((a, p) => (!a || p.end - p.start > a.end - a.start ? p : a), null);
    const place = (t: number) => {
      const row = Math.max(0, Math.min(rows.length - 1, Math.floor((t - first) / 3600)));
      const x = lab + ((t - rows[row]) / 3600) * RW, y = padT + row * rh;
      if (ph.current) { ph.current.style.transform = `translate(${x}px, ${y - 3}px)`; ph.current.style.height = `${rh - gap + 6}px`; }
      if (clockEl.current) clockEl.current.textContent = `${vhsDate(s.clockStart + t * 1000)}  ${clockAt(s.clockStart, t)}`;
      if (counterEl.current) counterEl.current.textContent = `SP ${counter(t)}`;
      const inside = pauses.findIndex((p) => t >= p.start && t <= p.end + 2);
      boxes.current.forEach((b, i) => b?.classList.toggle('is-on', i === inside));
      if (quietEl.current) {
        quietEl.current.style.visibility = inside >= 0 ? 'visible' : 'hidden';
        if (inside >= 0) quietEl.current.textContent = `QUIET ${Math.round(pauses[inside].end - pauses[inside].start)} S`;
      }
    };
    if (reducedMotion() || !key) { place(key ? key.start + 5 : s.duration / 2); return; }
    const LOOP = 28000, HOLD = 1800, rate = s.duration / LOOP;
    let raf = 0, last = performance.now(), t = 0, hold = 0, held = -1;
    const tick = (now: number) => {
      const dt = Math.min(100, now - last); last = now;
      if (hold > 0) hold -= dt;
      else {
        t += dt * rate;
        const p = pauses.findIndex((q) => t >= q.start + (q.end - q.start) * 0.6 && t < q.end + 60);
        if (p >= 0 && p !== held) { held = p; hold = HOLD; }
        if (t >= s.duration) { t = 0; held = -1; }
      }
      place(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const vis = () => { if (document.hidden) cancelAnimationFrame(raf); else { last = performance.now(); raf = requestAnimationFrame(tick); } };
    document.addEventListener('visibilitychange', vis);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', vis); };
  }, [W, s, height]);

  return (
    <div ref={ref} class="mon mon--hero" style={{ height: `${height}px` }}>
      {W > 0 && rows.map((hs, i) => {
        const y = padT + i * rh, a = Math.max(0, hs), b = Math.min(s.duration, hs + 3600);
        return (
          <div key={hs}>
            <div class="osd osd--row" style={{ left: '12px', top: `${y + (rh - gap) / 2 - 7}px` }} aria-hidden="true">{clockAt(s.clockStart, Math.max(0, hs), { seconds: false }).slice(0, 2)}</div>
            <canvas ref={(el) => { canvases.current[i] = el; }} aria-hidden="true" style={{ position: 'absolute', left: `${lab + ((a - hs) / 3600) * RW}px`, top: `${y}px` }} />
          </div>
        );
      })}
      {W > 0 && pauses.map((p, j) => {
        const row = Math.floor((p.start - first) / 3600), y = padT + row * rh;
        const x = lab + ((p.start - rows[row]) / 3600) * RW;
        return <i key={j} ref={(el) => { boxes.current[j] = el; }} class="mon__box" style={{ left: `${x - 2}px`, top: `${y - 3}px`, width: `${Math.max(5, ((p.end - p.start) / 3600) * RW + 4)}px`, height: `${rh - gap + 6}px` }} />;
      })}
      <div ref={ph} class="mon__ph mon__ph--hero" aria-hidden="true" />
      <div class="osd osd--tl" aria-hidden="true">▶ PLAY</div>
      <div class="osd osd--tr" aria-hidden="true">MIC 01</div>
      <div class="osd osd--bl" aria-hidden="true"><span ref={quietEl} class="osd__blk" style={{ visibility: 'hidden' }} /><br /><span ref={clockEl} /></div>
      <div class="osd osd--br" aria-hidden="true"><span ref={counterEl} /></div>
    </div>
  );
}

// ------------------------------------------------------------------ waveform helpers
export function MiniWave({ wave, from, to, hot, width = 64, height = 26 }: { wave: Wave; from: number; to: number; hot?: boolean; width?: number; height?: number }) {
  const d = useMemo(() => wavePaths(wave, { width, height, from, to, gamma: 0.5, minPx: 1 }).peak, [wave, from, to]);
  return <svg class="miniwave" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true"><path d={d} fill={hot ? AMBER : MUTED} opacity="0.9" /></svg>;
}

// ------------------------------------------------------------------ the clip panel
export interface ClipPanelHandle { play(): void }

/**
 * The zoomed moment: the clip's spectrogram as footage, its waveform with the quiet stretch
 * measured, and a transport. The playhead follows the audio.
 */
export function ClipPanel({ tape, moment, store, playToken, onPlaying }: {
  tape: Tape; moment: Moment | null; store: LocalStore | null; playToken: number; onPlaying?: (playing: boolean) => void;
}) {
  const s = tape.summary;
  const [clip, setClip] = useState<ClipMedia | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'missing' | 'error'>('idle');
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const monPh = useRef<HTMLDivElement>(null);
  const wavePh = useRef<SVGLineElement>(null);
  const [waveRef, W] = useWidth<HTMLDivElement>();
  const [desktopRef, desk] = useWidth<HTMLDivElement>();
  const big = desk >= 560;

  // Load the clip for the selected moment.
  useEffect(() => {
    audio.current?.pause(); setPlaying(false); setPos(0);
    const entry = moment?.clip;
    if (!entry) { setClip(null); setStatus('idle'); return; }
    let alive = true;
    setStatus('loading');
    loadClip(tape, entry, store)
      .then((c) => { if (alive) { setClip(c); setStatus('ready'); } })
      .catch((e: Error) => { if (alive) { setClip(null); setStatus(e.message === 'missing' ? 'missing' : 'error'); } });
    return () => { alive = false; };
  }, [tape.id, moment?.id]);

  useEffect(() => () => { audio.current?.pause(); }, []);
  useEffect(() => { onPlaying?.(playing); }, [playing]);

  const len = clip ? clip.end - clip.start : 1;

  // Move the playheads without re-rendering every frame.
  const paint = (t: number) => {
    if (!clip) return;
    const f = Math.max(0, Math.min(1, t / len));
    if (monPh.current) monPh.current.style.transform = `translateX(${f * (monPh.current.parentElement?.clientWidth ?? 0)}px)`;
    if (wavePh.current) { wavePh.current.setAttribute('x1', String(f * W)); wavePh.current.setAttribute('x2', String(f * W)); }
  };
  useEffect(() => { paint(pos); }, [clip, W, desk, pos]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0, lastSet = 0;
    const tick = (now: number) => {
      const t = audio.current?.currentTime ?? 0;
      paint(t);
      if (now - lastSet > 200) { lastSet = now; setPos(t); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, clip, W]);

  const play = async (from?: number) => {
    if (!clip) return;
    const a = (audio.current ??= new Audio());
    if (a.src !== clip.url && !a.src.endsWith(clip.url)) a.src = clip.url;
    a.onended = () => { setPlaying(false); setPos(0); paint(0); };
    a.onpause = () => setPlaying(false);
    const start = from ?? (pos > 0 && pos < len - 0.3 ? pos : 0);
    try { a.currentTime = start; } catch { /* not seekable yet */ }
    try { await a.play(); setPlaying(true); } catch { setStatus('error'); }
  };
  const toggle = () => { if (playing) { audio.current?.pause(); setPos(audio.current?.currentTime ?? pos); } else void play(); };

  // Play when the log asks for it.
  const lastToken = useRef(playToken);
  useEffect(() => {
    if (playToken !== lastToken.current && status === 'ready') { lastToken.current = playToken; void play(0); }
  }, [playToken, status, clip]);

  const seek = (t: number) => {
    const c = Math.max(0, Math.min(len, t));
    setPos(c); paint(c);
    if (audio.current && playing) audio.current.currentTime = c;
  };

  const nightAt = clip ? clip.start + pos : moment?.start ?? 0;
  const inQuiet = clip?.pause && pos >= clip.pause.start && pos <= clip.pause.end;
  const H = big ? 340 : 200;
  const label = moment ? `${momentTitle(moment)} at ${at(s, moment.start)}` : '';

  return (
    <div ref={desktopRef} class="clip">
      {clip ? (
        <Monitor spec={clip.spec} from={0} to={len} height={H} playRef={monPh} onPick={seek}
          osd={{
            tl: playing ? '▶ PLAY' : '❚❚ PAUSE', tr: 'MIC 01',
            bl: <>{inQuiet && <><span class="osd__blk">QUIET {Math.floor(pos - clip.pause!.start)} S</span><br /></>}{vhsDate(s.clockStart + nightAt * 1000)}  {clockAt(s.clockStart, nightAt)}</>,
            br: `SP ${counter(nightAt)}`,
          }} />
      ) : (
        <div class="mon mon--empty" style={{ height: `${H}px` }}>
          <p class="mon__msg">{status === 'loading' ? 'Loading the clip…' : status === 'missing' ? 'This clip is no longer on this phone.' : status === 'error' ? 'This clip could not play here.' : 'No clip kept for this moment.'}</p>
        </div>
      )}
      <div ref={waveRef} class="clip__wave">
        {clip && W > 0 && <ClipWave clip={clip} W={W} phRef={wavePh} onSeek={seek} />}
      </div>
      <div class="transport">
        <button type="button" class="play" disabled={!clip} onClick={toggle} aria-label={playing ? `Pause the clip` : `Play the clip, ${label}`}>
          <PlayIcon playing={playing} size={18} />
        </button>
        <div class="transport__t">
          <span class="mono">{clip ? clockAt(s.clockStart, clip.start + pos) : '--:--:--'} <span class="dim">/ {clip ? clockAt(s.clockStart, clip.end) : '--:--:--'}</span></span>
          <span class="transport__s">{clip ? `Clip ${Math.round(len)} s · ${s.sample ? 'sample night' : 'saved on this phone'}` : ' '}</span>
        </div>
      </div>
      {status === 'error' && <p class="note" role="status">Your browser would not play this clip. Try again, or use another browser.</p>}
    </div>
  );
}

function ClipWave({ clip, W, phRef, onSeek }: { clip: ClipMedia; W: number; phRef: preact.RefObject<SVGLineElement>; onSeek: (t: number) => void }) {
  const len = clip.end - clip.start, CH = 64;
  const w = useMemo(() => wavePaths(clip.wave, { width: W, height: CH - 18, gamma: 0.5, minPx: 1 }), [clip, W]);
  const p = clip.pause;
  const x0 = p ? xAt(p.start, W, 0, len) : 0, x1 = p ? xAt(p.end, W, 0, len) : 0;
  const lbl = p ? `${p.duration} S QUIET` : '', lw = lbl.length * 7.6 + 14;
  return (
    <svg width={W} height={CH} viewBox={`0 0 ${W} ${CH}`} role="img" aria-label={p ? `Clip waveform: ${p.duration} seconds of quiet, then a gasp` : 'Clip waveform'}
      onClick={(e) => { const r = (e.currentTarget as SVGElement).getBoundingClientRect(); onSeek(((e.clientX - r.left) / r.width) * len); }}>
      {p && <rect x={x0} y={18} width={x1 - x0} height={CH - 18} fill="none" stroke={AMBER} stroke-dasharray="3 3" />}
      <g transform="translate(0,18)"><path d={w.peak} fill={MUTED} opacity="0.45" /><path d={w.rms} fill={TEXT} /></g>
      {p && <>
        <path d={bracketPath(x0, x1, 8, 5)} stroke={AMBER} fill="none" stroke-width="1.2" />
        <rect x={(x0 + x1) / 2 - lw / 2} y={0} width={lw} height={16} fill="#0b0d0c" />
        <text x={(x0 + x1) / 2} y={12.5} text-anchor="middle" font-size="12.5" fill={AMBER} font-weight="500">{lbl}</text>
      </>}
      <line ref={phRef} x1={0} x2={0} y1={18} y2={CH} stroke={TEXT} stroke-width="1.5" />
    </svg>
  );
}

// ------------------------------------------------------------------ whole tape strip
export function WholeTape({ s, selected, onPick, height }: { s: TapeSummary; selected: number | null; onPick?: (t: number) => void; height: number }) {
  const { spec } = useMemo(() => nightPictures(s), [s]);
  const pauses = useMemo(() => s.entries.filter((e) => e.event.kind === 'pause').map((e) => e.event), [s]);
  const [ref, W] = useWidth<HTMLDivElement>();
  const D = Math.max(1, s.duration);
  const ticks = useMemo(() => hourTicks(s.clockStart, 0, D), [s]);
  const short = D < 2 * 3600;
  return (
    <div ref={ref} class="whole">
      <Monitor spec={spec} from={0} to={D} height={height} marks={pauses} playhead={selected} onPick={onPick} />
      {(s.gaps ?? []).filter((g) => g.dur >= 30).map((g, i) => W > 0 && (
        <i key={i} class="whole__gap" style={{ left: `${xAt(g.at, W, 0, D)}px`, width: `${Math.max(2, xAt(g.at + g.dur, W, 0, D) - xAt(g.at, W, 0, D))}px`, height: `${height}px` }} />
      ))}
      {W > 0 && (
        <svg width={W} height={24} viewBox={`0 0 ${W} 24`} class="ruler" aria-hidden="true">
          {(short ? [0, D / 4, D / 2, (3 * D) / 4, D].map((t) => ({ t, label: clockAt(s.clockStart, t, { seconds: D < 600 }) })) : ticks).map((k) => {
            const x = xAt(k.t, W, 0, D);
            if (x < 14 || x > W - 14) return null;
            return <g key={k.t}><line x1={x} x2={x} y1={0} y2={5} stroke={MUTED} /><text x={x} y={19} text-anchor="middle" font-size="12" fill={MUTED}>{k.label}</text></g>;
          })}
          {pauses.map((p, i) => { const x = xAt(p.start, W, 0, D); return <path key={i} d={`M${x - 4} 0h8l-4 5z`} fill={AMBER} />; })}
        </svg>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ the tape log
export function TapeLog({ s, list, selected, playing, onPlay }: {
  s: TapeSummary; list: Moment[]; selected: string | null; playing: boolean; onPlay: (m: Moment) => void;
}) {
  const [all, setAll] = useState(false);
  const { wave } = useMemo(() => nightPictures(s), [s]);
  const shown = all ? list : list.slice(0, 12);
  return (
    <>
      <ul class="log">
        {shown.map((m) => {
          const on = selected === m.id;
          const a = m.kind === 'snoring' ? m.start : m.start - 60, b = m.kind === 'snoring' ? m.end : m.end + 60;
          return (
            <li key={m.id} class={`log__row log__row--${m.kind} ${on ? 'is-on' : ''}`}>
              <span class="log__tm mono">{at(s, m.start)}</span>
              <div class="log__what"><div class="log__k">{m.kind === 'pause' ? 'Possible pause' : momentTitle(m)}</div><div class="log__d">{momentDetail(m)}</div></div>
              <MiniWave wave={wave} from={Math.max(0, a)} to={Math.min(s.duration, b)} hot={m.kind === 'pause'} />
              <button type="button" class="pb" disabled={!m.clip} aria-pressed={on && playing}
                aria-label={`${on && playing ? 'Pause' : 'Play'} ${momentTitle(m).toLowerCase()} at ${at(s, m.start)}`}
                onClick={() => onPlay(m)}>
                <PlayIcon playing={on && playing} />
              </button>
            </li>
          );
        })}
      </ul>
      {list.length > shown.length && <button type="button" class="btn btn--quiet log__more" onClick={() => setAll(true)}>Show all {list.length} moments</button>}
    </>
  );
}

// ------------------------------------------------------------------ nights strip (this week)
export function WeekStrip({ nights }: { nights: { label: string; pauses: number; current?: boolean }[] }) {
  return (
    <ol class="week">
      {nights.map((n, i) => (
        <li key={i} class={n.current ? 'is-on' : ''}><span class="week__n mono">{n.pauses}</span><span class="week__d mono">{n.label}</span></li>
      ))}
    </ol>
  );
}
