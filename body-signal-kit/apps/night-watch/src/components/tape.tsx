/** The morning tape: clip footage (the only place with the infrared look), the clip player and the moments list. */
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { LocalStore } from '@bsk/engine';
import type { Tape, TapeSummary } from '../app';
import { bracketPath, clockAt, drawSpectrogram, wavePaths, xAt, type Spec, type Wave } from '../draw/nightDraw';
import { loadClip, type ClipMedia } from '../night/clips';
import { at, counter, momentDetail, momentTitle, nightPictures, vhsDate, type Moment } from '../tape';
import { PlayIcon, reducedMotion, useWidth } from '../ui';

const TEXT = '#eef1f8', MUTED = '#a9b2c7', AMBER = '#f2c96b';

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
export function ClipPanel({ tape, moment, store, cmd, onPlaying }: {
  tape: Tape; moment: Moment | null; store: LocalStore | null; cmd: { n: number; play: boolean }; onPlaying?: (playing: boolean) => void;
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

  // Play or pause when the moments list asks for it.
  const lastCmd = useRef(cmd.n);
  useEffect(() => {
    if (cmd.n === lastCmd.current) return;
    if (!cmd.play) { lastCmd.current = cmd.n; audio.current?.pause(); return; }
    if (status === 'ready') { lastCmd.current = cmd.n; void play(0); }
  }, [cmd.n, status, clip]);

  const seek = (t: number) => {
    const c = Math.max(0, Math.min(len, t));
    setPos(c); paint(c);
    if (audio.current && playing) audio.current.currentTime = c;
  };

  const nightAt = clip ? clip.start + pos : moment?.start ?? 0;
  const inQuiet = clip?.pause && pos >= clip.pause.start && pos <= clip.pause.end;
  const H = big ? 300 : 188;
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
          <p class="mon__msg">{status === 'loading' ? 'Loading the clip…' : status === 'missing' ? 'This clip is no longer on this phone.' : status === 'error' ? 'This clip could not play here.' : moment ? 'No clip was kept for this moment.' : 'Pick a moment to play it.'}</p>
        </div>
      )}
      <div ref={waveRef} class="clip__wave">
        {clip && W > 0 && <ClipWave clip={clip} W={W} phRef={wavePh} onSeek={seek} />}
      </div>
      <div class="transport">
        <button type="button" class="play" disabled={!clip} onClick={() => { if (status === 'error') setStatus('ready'); toggle(); }} aria-label={playing ? `Pause the clip` : `Play the clip, ${label}`}>
          <PlayIcon playing={playing} size={18} />
        </button>
        <div class="transport__t">
          <span class="mono">{clip ? clockAt(s.clockStart, clip.start + pos) : '--:--:--'} <span class="dim">/ {clip ? clockAt(s.clockStart, clip.end) : '--:--:--'}</span></span>
          <span class="transport__s">{clip ? `${Math.round(len)} s clip${s.sample ? '' : ' · saved on this phone'}` : ' '}</span>
        </div>
      </div>
      {status === 'error' && <p class="note" role="status">This browser would not play the clip. Tap play to try again.</p>}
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
        <rect x={(x0 + x1) / 2 - lw / 2} y={0} width={lw} height={16} style={{ fill: "var(--raised)" }} />
        <text x={(x0 + x1) / 2} y={12.5} text-anchor="middle" font-size="13" fill={AMBER} font-weight="500" style={{ fontFamily: "var(--mono)" }}>{lbl}</text>
      </>}
      <line ref={phRef} x1={0} x2={0} y1={18} y2={CH} stroke={TEXT} stroke-width="1.5" />
    </svg>
  );
}

// ------------------------------------------------------------------ the tape log
export function TapeLog({ s, list, selected, playing, onPlay, onSelect }: {
  s: TapeSummary; list: Moment[]; selected: string | null; playing: boolean; onPlay: (m: Moment) => void; onSelect: (m: Moment) => void;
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
              <button type="button" class="log__what" onClick={() => onSelect(m)} aria-label={`Show ${momentTitle(m).toLowerCase()} at ${at(s, m.start)}`}><span class="log__k">{momentTitle(m)}</span><span class="log__d">{momentDetail(m)}</span></button>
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
      {list.length > shown.length && <button type="button" class="btn btn--ghost log__more" onClick={() => setAll(true)}>Show all {list.length} moments</button>}
    </>
  );
}

// ------------------------------------------------------------------ nights strip (this week)
export function WeekStrip({ nights }: { nights: { label: string; pauses: number; current?: boolean }[] }) {
  return (
    <ol class="week">
      {nights.map((n, i) => (
        <li key={i} class={n.current ? 'is-on' : ''}><span class="week__n mono">{n.pauses}</span><span class="week__d">{n.label}</span></li>
      ))}
    </ol>
  );
}
