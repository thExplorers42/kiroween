import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { LocalStore } from '@bsk/engine';
import { COPY } from '../copy';
import { IrPanel } from '../footage/IrPanel';
import { createIrBuffer, levelWindow, renderIr } from '../footage/ir';
import { buildLog, clock, counter, duration, nightOf, shortDuration, vhsDate, type LogItem } from '../tape';
import { BackLink, Bar, PlayIcon, plural, reducedMotion, useClipPlayer, type ClipPlayer, type Go, type Tape } from '../ui';

const LOG_PAGE = 60;

/** The clip that belongs to a log line, if one was kept. */
function clipOf(item: LogItem): string | undefined {
  return item.kind === 'snoring' ? item.clip?.clipKey : item.entry.clipKey;
}

export function TapeReview({ tape, store, go }: { tape: Tape; store: LocalStore | null; go: Go }) {
  const s = tape.summary;
  const D = Math.max(1, s.duration);
  const items = useMemo(() => buildLog(s.entries), [tape]);
  const player = useClipPlayer(store);
  const [ph, setPh] = useState(() => items.find((i) => i.kind === 'pause')?.start ?? 0);
  const [scanning, setScanning] = useState(false);
  const [flipping, setFlipping] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const at = (sec: number) => clock(s.clockStart + sec * 1000);

  // Footage window: up to 20 minutes of the night, centred on the playhead.
  const span = Math.min(D, 1200);
  const energy = useMemo(() => levelWindow(s.level, ph - span / 2, ph + span / 2, 240), [ph, tape]);
  const current = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < items.length; i++) if (items[i].start <= ph + 0.5) idx = i;
    return idx;
  }, [ph, items]);
  const cur = current >= 0 ? items[current] : null;
  const burn = cur && ph <= cur.end + Math.max(15, span / 40) ? cur : null;

  // Scan: sweep the whole night in about 20 s, like fast-forwarding the tape.
  useEffect(() => {
    if (!scanning) return;
    let raf = 0, last = performance.now();
    const rate = D / 20;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      setPh((p) => {
        const n = p + dt * rate;
        if (n >= D) { setScanning(false); return D; }
        return n;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scanning]);

  const jump = (dir: 1 | -1) => {
    setScanning(false);
    const target = dir > 0 ? items.find((i) => i.start > ph + 0.5) : [...items].reverse().find((i) => i.start < ph - 0.5);
    if (target) setPh(target.start);
  };
  const seekTo = (item: LogItem, play = false) => {
    setScanning(false); setPh(item.start);
    const key = clipOf(item);
    if (play && key) player.toggle(key);
  };

  const flip = () => {
    player.stop(); setScanning(false);
    if (reducedMotion()) { go({ name: 'printout', tape }); return; }
    setFlipping(true);
    setTimeout(() => go({ name: 'printout', tape, flip: true }), 280);
  };

  const del = async () => {
    await store?.deleteBlobs(tape.id + '/').catch(() => undefined);
    await store?.deleteSession(tape.id).catch(() => undefined);
    go({ name: 'home' });
  };

  const curClip = cur ? clipOf(cur) : undefined;
  const shown = showAll ? items : items.slice(0, LOG_PAGE);

  return (
    <main class="screen">
      <Bar
        left={<BackLink onClick={() => go({ name: 'home' })}>Tapes</BackLink>}
        title={tape.mode === 'demo' ? 'Sample tape' : 'Tape'}
        right={<button class="link" onClick={flip}>Printout</button>}
      />
      <div class="stack" style={{ gap: '6px' }}>
        <p class="kicker">{vhsDate(s.clockStart)} · {at(0)} to {at(s.duration)}</p>
        <h1 class="h1">The night of {nightOf(s)}</h1>
        {tape.mode === 'demo' && <p class="muted">The sample night: synthetic audio generated in your browser, of someone who snores with three long silences.</p>}
      </div>

      <div class="split">
        <div class="stack sticky">
          <IrPanel energy={() => energy} version={Math.round(ph * 10)} live dayswitch={flipping}>
            <div class="osd" aria-hidden="true">
              <div class="osd__row"><span class="rec"><i style={{ background: '#f2f6ef', boxShadow: 'none', borderRadius: '0', clipPath: 'polygon(0 0, 100% 50%, 0 100%)' }} />{scanning ? 'PLAY ▶▶' : 'PLAY'}</span><span>MIC 01 &nbsp;IR</span></div>
              <div class="osd__mid">{flipping && <span>DAY MODE</span>}</div>
              <div class="osd__burn">
                {burn && <span class={burn.kind === 'pause' ? 'is-pause' : ''}>{burnLabel(burn)}</span>}
              </div>
              <div class="osd__row"><span>{vhsDate(s.clockStart + ph * 1000).replace('. ', '.')} &nbsp;{at(ph)}</span><span>SP {counter(ph)}</span></div>
            </div>
            <span class="osd__playhead" aria-hidden="true" />
          </IrPanel>

          <Scrub tape={tape} ph={ph} onSeek={(v) => { setScanning(false); setPh(v); }} items={items} at={at} />

          <div class="transport">
            <button class="btn btn--small" onClick={() => jump(-1)} aria-label="Previous event"><span aria-hidden="true">◀</span> Prev</button>
            {curClip
              ? <button class="btn btn--small btn--primary" onClick={() => player.toggle(curClip)} aria-label={`${player.playing === curClip ? 'Stop' : 'Play'} the clip at ${at(cur!.start)}`}>{player.playing === curClip ? '■ Stop' : '▶ Play clip'}</button>
              : <button class="btn btn--small" onClick={() => setScanning((v) => !v)} aria-pressed={scanning}>{scanning ? '■ Stop scan' : '▶▶ Scan night'}</button>}
            <button class="btn btn--small" onClick={() => jump(1)} aria-label="Next event">Next <span aria-hidden="true">▶</span></button>
          </div>
          {curClip && <button class="link" style={{ alignSelf: 'center' }} onClick={() => setScanning((v) => !v)} aria-pressed={scanning}>{scanning ? 'Stop the scan' : 'Scan the whole night'}</button>}
          {player.error && <p class="warn" role="status">{player.error}</p>}

          <dl class="stats">
            <div><dt>Recorded</dt><dd>{shortDuration(s.duration)}</dd></div>
            <div><dt>Snoring</dt><dd>{s.snoreMinutes}<small>min</small></dd></div>
            <div><dt>Possible pauses</dt><dd class={s.pauses ? 'is-pause' : ''}>{s.pauses}</dd></div>
            <div><dt>Longest silence</dt><dd>{s.longestPause ? `${Math.round(s.longestPause)} s` : '—'}</dd></div>
          </dl>
        </div>

        <div class="stack">
          <section aria-labelledby="log-h" class="stack" style={{ gap: '0' }}>
            <div class="live-now"><h2 id="log-h" class="h2">Tape log</h2><span class="live-now__sub">{plural(items.length, 'entry', 'entries')}</span></div>
            {!items.length && (
              <p class="muted" style={{ marginTop: '12px' }}>Nothing stood out. No snoring and no long silences were heard. The tape only covers what the microphone could hear.</p>
            )}
            <ol class="log">
              {shown.map((it, i) => (
                <LogRow key={i} item={it} at={at} player={player} current={i === current} onSeek={() => seekTo(it)} />
              ))}
            </ol>
            {items.length > LOG_PAGE && !showAll && (
              <button class="btn btn--small" style={{ marginTop: '12px' }} onClick={() => setShowAll(true)}>Show all {items.length} entries</button>
            )}
          </section>

          <div class="note">
            <p><strong>{COPY.reportSignpost}</strong></p>
            <p>{COPY.wellness} {COPY.perHourNote}</p>
          </div>
          <div class="actions">
            <button class="btn btn--primary" onClick={flip}>Print for my doctor</button>
            <button class="btn" onClick={() => go({ name: 'screening', back: { name: 'tape', tape } })}>Signs and STOP-Bang screening</button>
          </div>
          {!confirmDel
            ? <button class="link link--danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDel(true)}>Delete this tape</button>
            : (
              <div class="confirm" role="group" aria-labelledby="del-q">
                <p id="del-q">Delete this tape and its clips from this phone? This cannot be undone.</p>
                <div class="confirm__row">
                  <button class="btn" onClick={() => void del()}>Delete tape</button>
                  <button class="btn" onClick={() => setConfirmDel(false)}>Keep it</button>
                </div>
              </div>
            )}
        </div>
      </div>
    </main>
  );
}

function burnLabel(item: LogItem): string {
  if (item.kind === 'pause') return `POSSIBLE PAUSE ${Math.round(item.event.duration)} S`;
  if (item.kind === 'snoring') return `SNORING · ${item.count}`;
  return 'SOUND';
}

function LogRow({ item, at, player, current, onSeek }: { item: LogItem; at(s: number): string; player: ClipPlayer; current: boolean; onSeek(): void }) {
  const key = clipOf(item);
  let kind = '', title = '', body = '';
  if (item.kind === 'pause') {
    const sec = Math.round(item.event.duration);
    kind = 'Possible pause'; title = `${sec} s of silence, then a loud breath`; body = COPY.pauseLine(sec);
  } else if (item.kind === 'snoring') {
    kind = 'Snoring'; title = `${plural(item.count, 'snore', 'snores')} over ${duration(Math.max(1, item.end - item.start))}`; body = COPY.snoreExplain;
  } else {
    kind = 'Sound'; title = `${Math.max(1, Math.round(item.end - item.start))} s`; body = COPY.soundExplain;
  }
  const playing = !!key && player.playing === key;
  const spoken = item.kind === 'pause' ? `possible breathing pause at ${at(item.start)}, ${Math.round(item.event.duration)} seconds` : `${kind.toLowerCase()} at ${at(item.start)}`;
  return (
    <li class={`log__item log__item--${item.kind}`} aria-current={current ? 'true' : undefined}>
      <button class="log__time" onClick={onSeek} aria-label={`Show ${spoken} on the tape`}>{at(item.start)}</button>
      <div>
        <div class="log__kind">{kind}</div>
        <p class="log__title">{title}</p>
        <p class="log__body">{body}</p>
      </div>
      {key
        ? <button class="play" aria-pressed={playing} onClick={() => player.toggle(key)} aria-label={`${playing ? 'Stop' : 'Play'} clip, ${spoken}`}><PlayIcon playing={playing} /></button>
        : <span class="play play--none" aria-hidden="true" />}
    </li>
  );
}

/** The whole night at a glance: a static IR strip with pause markers and a playhead. */
function Scrub({ tape, ph, onSeek, items, at }: { tape: Tape; ph: number; onSeek(v: number): void; items: LogItem[]; at(s: number): string }) {
  const s = tape.summary;
  const D = Math.max(1, s.duration);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current; const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const W = 480, H = 40; c.width = W; c.height = H;
    const buf = createIrBuffer(W, H, 0.15);
    renderIr(buf, { energy: levelWindow(s.level, 0, D, W), seed: 7, noise: 0.08, centre: 0.5 });
    ctx.putImageData(new ImageData(buf.data as unknown as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0);
  }, [tape]);
  const pauses = items.filter((i) => i.kind === 'pause');
  const ticks = D >= 3600 ? Math.min(6, Math.floor(D / 3600)) : 3;
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'PageUp' && e.key !== 'PageDown') return;
    e.preventDefault();
    const t = e.key === 'PageDown' ? items.find((i) => i.start > ph + 0.5) : [...items].reverse().find((i) => i.start < ph - 0.5);
    if (t) onSeek(t.start);
  };
  return (
    <div>
      <div class="scrub">
        <canvas ref={cv} aria-hidden="true" />
        {pauses.map((p, i) => <span key={i} class="scrub__m" style={{ left: `${(p.start / D) * 100}%` }} />)}
        <span class="scrub__head" style={{ left: `${(ph / D) * 100}%` }} />
        <input
          type="range" min={0} max={D} step={D > 600 ? 60 : 1} value={ph}
          aria-label="Position on the tape. Page up and page down jump between events."
          aria-valuetext={`${at(ph)}${pauses.length ? `, ${pauses.length} possible pauses marked` : ''}`}
          onInput={(e) => onSeek(Number((e.target as HTMLInputElement).value))}
          onKeyDown={onKey}
        />
      </div>
      <div class="scrub__hours" aria-hidden="true">
        {Array.from({ length: ticks + 1 }, (_, i) => <span key={i}>{clock(s.clockStart + (D * i / ticks) * 1000, D < 600).replace(/ (AM|PM)$/, '')}</span>)}
      </div>
    </div>
  );
}
