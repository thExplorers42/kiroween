import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  openLocalStore, startSession, SensorError,
  type AudioBlock, type LocalStore, type RunningSession, type StoredSession,
} from '@bsk/engine';
import '@fontsource/vt323/400.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import './styles.css';
import { nightWatch, sampleClockStart, type LoggedEvent, type TapeSummary } from './app';
import type { DetectorState } from './detector';
import { COPY } from './copy';
import { buildLog, clock, counter, duration, nightOf, shortDuration, vhsDate, type LogItem } from './tape';
import { loadScreening, saveScreening, type Screening } from './screening';

type Tape = StoredSession<TapeSummary>;
type Screen =
  | { name: 'home' }
  | { name: 'prepare' }
  | { name: 'watch'; mode: 'live' | 'demo' }
  | { name: 'tape'; tape: Tape }
  | { name: 'summary'; tape: Tape }
  | { name: 'screening'; back: Screen };

function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [store, setStore] = useState<LocalStore | null>(null);
  useEffect(() => { void openLocalStore('night-watch').then(setStore); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);
  const go = setScreen;

  switch (screen.name) {
    case 'home': return <Home store={store} go={go} />;
    case 'prepare': return <Prepare go={go} />;
    case 'watch': return <Watch key={screen.mode} mode={screen.mode} store={store} go={go} />;
    case 'tape': return <TapeView tape={screen.tape} store={store} go={go} />;
    case 'summary': return <DoctorSummary tape={screen.tape} go={go} />;
    case 'screening': return <ScreeningView onBack={() => go(screen.back)} />;
  }
}

/* ------------------------------------------------------------------ Home */

function Home({ store, go }: { store: LocalStore | null; go(s: Screen): void }) {
  const [tapes, setTapes] = useState<Tape[] | null>(null);
  useEffect(() => { if (store) void store.listSessions<TapeSummary>('night-watch').then(setTapes); }, [store]);
  const now = useClock();
  return (
    <main class="screen home">
      <div class="osd osd--top" aria-hidden="true">
        <span class="rec"><span class="rec__dot" />STBY</span>
        <span>MIC 01</span>
      </div>
      <header class="masthead">
        <p class="osd-text osd-text--dim" aria-hidden="true">{vhsDate(now)} &nbsp; {clock(now)}</p>
        <h1 class="title">Night Watch</h1>
        <p class="tagline">{COPY.tagline}</p>
      </header>
      <p class="lede">{COPY.pitch}</p>
      <div class="actions">
        <button class="btn btn--rec" onClick={() => go({ name: 'prepare' })}><span class="rec__dot" aria-hidden="true" />Start tonight's watch</button>
        <button class="btn btn--ghost" onClick={() => go({ name: 'watch', mode: 'demo' })}>▶▶ Play a sample night · 30 s</button>
      </div>

      <section class="section" aria-labelledby="tapes-h">
        <h2 id="tapes-h" class="section__h">Tapes</h2>
        {tapes === null && <p class="muted">Loading tapes…</p>}
        {tapes?.length === 0 && <p class="muted">No tapes yet. Your first night will appear here. Or play the sample night to see what a tape looks like.</p>}
        {!!tapes?.length && (
          <ul class="tapes">
            {tapes.map((t, i) => (
              <li key={t.id}>
                <button class="tape-row" onClick={() => go({ name: 'tape', tape: t })}>
                  <span class="tape-row__label">TAPE {String(tapes.length - i).padStart(2, '0')}{t.mode === 'demo' ? ' · SAMPLE' : ''}</span>
                  <span class="tape-row__night">{nightOf(t.summary)}</span>
                  <span class="tape-row__stats">{duration(t.summary.duration)} · {t.summary.snoreMinutes} snore min · {t.summary.pauses} possible {t.summary.pauses === 1 ? 'pause' : 'pauses'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button class="card card--link" onClick={() => go({ name: 'screening', back: { name: 'home' } })}>
        <span class="card__kicker">Before you see a doctor</span>
        <span class="card__title">Signs of sleep apnea, and the STOP-Bang screening</span>
        <span class="card__go" aria-hidden="true">→</span>
      </button>

      <footer class="fineprint">
        <p>{COPY.privacy}</p>
        <p>{COPY.notMedical}</p>
        <p><a href="https://github.com/saurabh4269/body-signal-kit" target="_blank" rel="noreferrer">Source code</a></p>
      </footer>
    </main>
  );
}

/* ------------------------------------------------------------------ Prepare */

function Prepare({ go }: { go(s: Screen): void }) {
  const items = [
    'Plug the phone in. The screen stays on all night.',
    'Put it on the bedside table, within an arm\'s length of your head, microphone towards you.',
    'Turn on Do Not Disturb so calls and alerts do not wake you or end up on the tape.',
    'If you share the bed, the tape will hear both of you. Note that on the summary.',
  ];
  const [checked, setChecked] = useState<boolean[]>(items.map(() => false));
  return (
    <main class="screen">
      <header class="bar">
        <button class="link" onClick={() => go({ name: 'home' })}>Back</button>
        <span class="osd-text">PRE-ROLL</span>
        <span />
      </header>
      <h1 class="title title--sm">Before you sleep</h1>
      <ul class="checklist">
        {items.map((t, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={checked[i]} onChange={() => setChecked(checked.map((c, j) => (j === i ? !c : c)))} />
              <span>{t}</span>
            </label>
          </li>
        ))}
      </ul>
      <p class="muted">Your browser will ask for the microphone. The first minute is used to learn how quiet your room is.</p>
      <div class="actions">
        <button class="btn btn--rec" onClick={() => go({ name: 'watch', mode: 'live' })}><span class="rec__dot" aria-hidden="true" />Start recording</button>
        <button class="btn btn--ghost" onClick={() => go({ name: 'watch', mode: 'demo' })}>Try the sample night first</button>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ Watch */

const NOW_LABEL: Record<DetectorState['now'], string> = {
  settling: 'Learning the room', quiet: 'Quiet', breathing: 'Breathing', snoring: 'Snoring', sound: 'Movement or sound',
};

function Watch({ mode, store, go }: { mode: 'live' | 'demo'; store: LocalStore | null; go(s: Screen): void }) {
  const [st, setSt] = useState<DetectorState | null>(null);
  const [log, setLog] = useState<LoggedEvent[]>([]);
  const [error, setError] = useState<SensorError | null>(null);
  const [progress, setProgress] = useState<[number, number]>([0, 1]);
  const [wake, setWake] = useState<boolean | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  const [dim, setDim] = useState(false);
  const [saving, setSaving] = useState(false);
  const run = useRef<RunningSession<AudioBlock, TapeSummary> | null>(null);
  const startedAt = useMemo(() => Date.now(), []);
  const demoClock = useMemo(() => sampleClockStart(), []);
  const wall = useClock();
  const meter = useRef<number[]>([]);

  const finish = async () => {
    if (!run.current || saving) return;
    setSaving(true);
    const rec = await run.current.stop();
    const tape: Tape = { id: rec.id, app: rec.app, mode: rec.mode, startedAt: rec.startedAt, endedAt: rec.endedAt, summary: rec.summary };
    await store?.putSession(tape).catch(() => undefined);
    go({ name: 'tape', tape });
  };
  const finishRef = useRef(finish); finishRef.current = finish;

  useEffect(() => {
    let cancelled = false; let lastUi = 0;
    startSession(nightWatch, mode, {
      store, speed: 60,
      onProgress: (t, d) => setProgress([t, d]),
      onEnd: () => { void finishRef.current(); },
    }, {
      onOutput(o) {
        if (o.type === 'event') { setLog((l) => (l.includes(o.entry) ? [...l] : [...l, o.entry])); return; }
        meter.current.push(Math.max(0, o.state.db - o.state.floor));
        if (meter.current.length > 120) meter.current.shift();
        const now = performance.now();
        if (now - lastUi > 150) { lastUi = now; setSt(o.state); }
      },
      onWakeLock: (a) => setWake(a),
    }).then((r) => {
      if (cancelled) { void r.stop(); return; }
      run.current = r;
      if (r.wakeLock && !r.wakeLock.supported) setWake(false);
    }).catch((e: SensorError) => { if (!cancelled) setError(e); });
    return () => { cancelled = true; if (!saving) void run.current?.stop(); };
  }, []);

  if (error) {
    return (
      <main class="screen center">
        <div class="osd-text osd-text--red">NO SIGNAL</div>
        <h1 class="title title--sm">The microphone did not start</h1>
        <p class="lede">{error.message}</p>
        {error.code === 'denied' && <p class="muted">Allow microphone access for this site in your browser settings, then try again.</p>}
        <div class="actions">
          <button class="btn btn--ghost" onClick={() => go({ name: 'watch', mode: 'demo' })}>Play the sample night instead</button>
          <button class="link" onClick={() => go({ name: 'home' })}>Back</button>
        </div>
      </main>
    );
  }

  const t = st?.t ?? 0;
  const clockMs = mode === 'demo' ? demoClock + t * 1000 : wall;
  const elapsed = mode === 'demo' ? t : (wall - startedAt) / 1000;
  const pauses = log.filter((e) => e.event.kind === 'pause').length;
  const snores = log.filter((e) => e.event.kind === 'snore').length;
  const recent = [...log].reverse().filter((e) => e.event.kind !== 'snore' || e.clipKey).slice(0, 4);
  const silent = st && st.silentFor >= 4 ? st.silentFor : 0;

  return (
    <main class={`screen watch ${dim ? 'is-dim' : ''}`} onClick={() => dim && setDim(false)}>
      <div class="osd osd--top">
        <span class="rec rec--on"><span class="rec__dot" />{mode === 'demo' ? '▶▶ ×60' : 'REC'}</span>
        <span>MIC 01</span>
      </div>
      <div class="watch__clock" aria-live="off">
        <div class="osd-text osd-text--huge">{clock(clockMs)}</div>
        <div class="osd-text osd-text--dim">{vhsDate(clockMs)} &nbsp; SP &nbsp; {counter(elapsed)}</div>
      </div>

      <div class="watch__now" aria-live="polite">
        <span class={`now now--${st?.now ?? 'settling'}`}>{NOW_LABEL[st?.now ?? 'settling']}</span>
        {silent > 0 && <span class="silence">silence {Math.floor(silent)} s</span>}
      </div>
      <Meter values={meter.current} />

      <dl class="counts">
        <div><dt>Snores</dt><dd>{snores}</dd></div>
        <div><dt>Possible pauses</dt><dd class={pauses ? 'is-red' : ''}>{pauses}</dd></div>
        <div><dt>Screen</dt><dd class="small">{wake === null ? '…' : wake ? 'stays on' : 'may sleep'}</dd></div>
      </dl>
      {wake === false && mode === 'live' && <p class="warn">This browser cannot keep the screen on. Set auto-lock to "never" for tonight, or the recording will stop when the screen locks.</p>}

      <ol class="ticker" aria-label="Latest events">
        {recent.map((e) => (
          <li key={e.id} class={`ticker__item ticker__item--${e.event.kind}`}>
            <span class="ticker__time">{clock((mode === 'demo' ? demoClock : startedAt) + e.event.start * 1000)}</span>
            <span>{e.event.kind === 'pause' ? `POSSIBLE PAUSE ${Math.round(e.event.end - e.event.start)} s` : e.event.kind === 'snore' ? 'SNORE · clip kept' : 'SOUND'}</span>
          </li>
        ))}
      </ol>

      {mode === 'demo' && (
        <div class="tapebar" aria-label="Sample night progress">
          <span style={{ transform: `scaleX(${Math.min(1, progress[0] / progress[1])})` }} />
          <p class="muted">Sample night: {duration(progress[1])} of synthetic bedroom audio, played through the real detector at 60× speed.</p>
        </div>
      )}

      <div class="actions actions--watch">
        {mode === 'live' && <button class="btn btn--ghost" onClick={(e) => { e.stopPropagation(); setDim(true); }}>Dim the screen</button>}
        {!confirmStop
          ? <button class="btn btn--ghost" onClick={() => setConfirmStop(true)}>{mode === 'demo' ? 'Stop and see the tape' : 'Stop watching'}</button>
          : (
            <div class="confirm" role="group" aria-label="Confirm stop">
              <span>End the watch and save the tape?</span>
              <button class="btn btn--rec" disabled={saving} onClick={() => void finish()}>{saving ? 'Saving…' : 'End and save'}</button>
              <button class="link" onClick={() => setConfirmStop(false)}>Keep watching</button>
            </div>
          )}
      </div>
      {dim && <div class="dimmer" aria-hidden="true"><span>{clock(clockMs, false)} · REC · tap to wake</span></div>}
    </main>
  );
}

function Meter({ values }: { values: number[] }) {
  return (
    <div class="meter" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => {
        const v = values[values.length - 60 + i] ?? 0;
        return <span key={i} style={{ transform: `scaleY(${Math.min(1, 0.04 + v / 40)})` }} class={v > 25 ? 'hot' : ''} />;
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Tape */

function TapeView({ tape, store, go }: { tape: Tape; store: LocalStore | null; go(s: Screen): void }) {
  const s = tape.summary;
  const items = useMemo(() => buildLog(s.entries), [tape]);
  const player = useClipPlayer(store);
  const at = (sec: number) => clock(s.clockStart + sec * 1000);
  const del = async () => {
    if (!confirm('Delete this tape and its clips from this device?')) return;
    await store?.deleteBlobs(tape.id + '/'); await store?.deleteSession(tape.id);
    go({ name: 'home' });
  };
  return (
    <main class="screen tape">
      <header class="bar">
        <button class="link" onClick={() => go({ name: 'home' })}>Tapes</button>
        <span class="osd-text">{tape.mode === 'demo' ? 'SAMPLE TAPE' : 'EVIDENCE TAPE'}</span>
        <button class="link" onClick={() => go({ name: 'summary', tape })}>Summary</button>
      </header>
      <div class="tape__head">
        <p class="osd-text osd-text--dim">PLAY ▶ {vhsDate(s.clockStart)} · {at(0)} → {at(s.duration)}</p>
        <h1 class="title title--sm">The night of {nightOf(s)}</h1>
        {tape.mode === 'demo' && <p class="muted">This is the sample night: synthetic audio, generated in your browser, of someone who snores with three long silences.</p>}
      </div>

      <dl class="stats">
        <div><dt>Recorded</dt><dd>{shortDuration(s.duration)}</dd></div>
        <div><dt>Snoring</dt><dd>{s.snoreMinutes} <small>min</small></dd></div>
        <div><dt>Possible pauses</dt><dd class={s.pauses ? 'is-red' : ''}>{s.pauses}</dd></div>
        <div><dt>Longest silence</dt><dd>{s.longestPause ? `${Math.round(s.longestPause)} s` : '—'}</dd></div>
      </dl>

      <Timeline tape={s} />

      <section aria-labelledby="log-h" class="section">
        <h2 id="log-h" class="section__h">Evidence log</h2>
        {!items.length && <p class="muted">Nothing stood out. No snoring and no long silences were heard. The tape still only covers what the microphone could hear.</p>}
        <ol class="log">
          {items.map((it, i) => <LogRow key={i} item={it} at={at} player={player} />)}
        </ol>
      </section>

      <div class="card card--note">
        <p>{COPY.notMedical} {COPY.perHourNote}</p>
        {s.pauses > 0 && <p>If you also snore loudly or feel sleepy in the day, show this tape's summary to a doctor.</p>}
      </div>
      <div class="actions">
        <button class="btn btn--paper" onClick={() => go({ name: 'summary', tape })}>Open the doctor summary</button>
        <button class="btn btn--ghost" onClick={() => go({ name: 'screening', back: { name: 'tape', tape } })}>Signs and STOP-Bang screening</button>
        <button class="link danger" onClick={() => void del()}>Delete this tape</button>
      </div>
    </main>
  );
}

function LogRow({ item, at, player }: { item: LogItem; at(s: number): string; player: ClipPlayer }) {
  const clip = item.kind === 'snoring' ? item.clip : item.entry.clipKey ? item.entry : undefined;
  let tag = '', title = '', body = '';
  if (item.kind === 'pause') {
    tag = 'POSSIBLE PAUSE'; title = `${Math.round(item.event.duration)} s of silence`;
    body = COPY.pauseExplain(Math.round(item.event.duration));
  } else if (item.kind === 'snoring') {
    tag = 'SNORING'; title = `${item.count} snores over ${duration(Math.max(1, item.end - item.start))}`;
    body = COPY.snoreExplain;
  } else {
    tag = 'SOUND'; title = `${Math.max(1, Math.round(item.end - item.start))} s`;
    body = COPY.soundExplain;
  }
  const playing = clip && player.playing === clip.clipKey;
  return (
    <li class={`log__item log__item--${item.kind}`}>
      <div class="log__time">{at(item.start)}</div>
      <div class="log__main">
        <div class="log__tag">{tag}</div>
        <div class="log__title">{title}</div>
        <p class="log__body">{body}</p>
        {clip?.clipKey && (
          <button class="clip" onClick={() => player.toggle(clip.clipKey!)} aria-label={`${playing ? 'Stop' : 'Play'} clip at ${at(item.start)}`}>
            <span class="clip__icon" aria-hidden="true">{playing ? '■' : '▶'}</span>
            <span class="clip__wave" aria-hidden="true">
              {(clip.wave ?? []).map((v, i) => <span key={i} style={{ transform: `scaleY(${Math.max(0.06, v)})` }} />)}
            </span>
          </button>
        )}
      </div>
    </li>
  );
}

function Timeline({ tape }: { tape: TapeSummary }) {
  const W = 1000, H = 140, D = Math.max(1, tape.duration);
  const x = (t: number) => (t / D) * W;
  const lvl = tape.level;
  const path = lvl.length ? `M0,${H - 30} ` + lvl.map(([t, v]) => `L${x(t).toFixed(1)},${(H - 30 - Math.min(1, v / 45) * (H - 50)).toFixed(1)}`).join(' ') + ` L${W},${H - 30} Z` : '';
  const ticks = Math.min(8, Math.max(2, Math.round(D / 600)));
  return (
    <figure class="timeline">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Timeline of the night: ${tape.pauses} possible pauses marked in red, snores in amber`}>
        <path d={path} class="timeline__level" />
        {tape.entries.filter((e) => e.event.kind === 'snore').map((e, i) => (
          <line key={'s' + i} x1={x(e.event.start)} x2={x(e.event.start)} y1={H - 26} y2={H - 16} class="timeline__snore" />
        ))}
        {tape.entries.filter((e) => e.event.kind === 'pause').map((e, i) => (
          <rect key={'p' + i} x={x(e.event.start)} width={Math.max(4, x(e.event.end) - x(e.event.start))} y={6} height={H - 36} class="timeline__pause" />
        ))}
        <line x1="0" x2={W} y1={H - 30} y2={H - 30} class="timeline__axis" />
      </svg>
      <div class="timeline__labels" aria-hidden="true">
        {Array.from({ length: ticks + 1 }, (_, i) => <span key={i}>{clock(tape.clockStart + (D * i / ticks) * 1000, false)}</span>)}
      </div>
      <figcaption class="timeline__legend">
        <span><i class="sw sw--level" />loudness</span>
        <span><i class="sw sw--snore" />snore</span>
        <span><i class="sw sw--pause" />possible pause</span>
      </figcaption>
    </figure>
  );
}

interface ClipPlayer { playing: string | null; toggle(key: string): void }

function useClipPlayer(store: LocalStore | null): ClipPlayer {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const stop = () => { audio.current?.pause(); if (url.current) URL.revokeObjectURL(url.current); url.current = null; setPlaying(null); };
  useEffect(() => stop, []);
  return {
    playing,
    async toggle(key) {
      if (playing === key) { stop(); return; }
      stop();
      const blob = await store?.getBlob(key);
      if (!blob) { alert('This clip is no longer on this device.'); return; }
      url.current = URL.createObjectURL(blob);
      audio.current ??= new Audio();
      audio.current.src = url.current;
      audio.current.onended = () => stop();
      setPlaying(key);
      await audio.current.play().catch(() => stop());
    },
  };
}

/* ------------------------------------------------------------------ Doctor summary */

function DoctorSummary({ tape, go }: { tape: Tape; go(s: Screen): void }) {
  const s = tape.summary;
  const scr = loadScreening();
  const pauses = s.entries.filter((e) => e.event.kind === 'pause');
  const at = (sec: number) => clock(s.clockStart + sec * 1000);
  return (
    <main class="paper-wrap">
      <div class="paper-bar no-print">
        <button class="link" onClick={() => go({ name: 'tape', tape })}>Back to tape</button>
        <button class="btn btn--paper" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <article class="paper">
        <header class="paper__head">
          <div>
            <h1>Night Watch: overnight sound summary</h1>
            <p>Night of {nightOf(s)} · {at(0)} to {at(s.duration)} · {duration(s.duration)} recorded{tape.mode === 'demo' ? ' · SAMPLE DATA, NOT A REAL NIGHT' : ''}</p>
          </div>
        </header>
        <section>
          <h2>What the phone heard</h2>
          <table class="paper__stats">
            <tbody>
              <tr><th>Snoring</th><td>{s.snoreEvents} snores in {s.snoreMinutes} minutes with two or more snores</td></tr>
              <tr><th>Possible breathing pauses</th><td>{s.pauses} silences of 10 s or longer after regular breathing, each ended by a loud breath or snort{s.duration >= 7200 ? ` (${s.pausesPerHour} per hour recorded)` : ''}</td></tr>
              <tr><th>Longest silence</th><td>{s.longestPause ? `${Math.round(s.longestPause)} s` : 'none'}</td></tr>
            </tbody>
          </table>
          {pauses.length > 0 && (
            <>
              <h3>Possible pauses</h3>
              <table class="paper__list">
                <thead><tr><th>Time</th><th>Silence</th><th>Clip on phone</th></tr></thead>
                <tbody>
                  {pauses.slice(0, 20).map((p) => (
                    <tr key={p.id}><td>{at(p.event.start)}</td><td>{Math.round(p.event.end - p.event.start)} s</td><td>{p.clipKey ? 'yes' : 'no'}</td></tr>
                  ))}
                </tbody>
              </table>
              {pauses.length > 20 && <p>…and {pauses.length - 20} more on the phone.</p>}
            </>
          )}
        </section>
        <section>
          <h2>Screening and symptoms (self-reported)</h2>
          <p><strong>STOP-Bang score:</strong> {scr.stopBang !== null ? `${scr.stopBang} / 8 (taken at stopbang.ca)` : 'not taken'}</p>
          <ul class="paper__signs">
            {COPY.signs.map((x) => <li key={x.id}>{scr.signs.includes(x.id) ? '☒' : '☐'} {x.text}</li>)}
          </ul>
          <p class="paper__fine">{COPY.signsNote}</p>
        </section>
        <section>
          <h2>How this was measured, and its limits</h2>
          <p>A phone on the bedside table recorded sound on the device. Software measured loudness against the room's noise floor and flagged snores (loud, low-pitched, buzzy sounds in rhythm with breathing) and silences of 10 seconds or more that followed regular breathing sounds and ended with a loud breath. It cannot see chest movement or blood oxygen, it cannot tell two sleepers apart, and quiet breathing may be missed. Pauses per hour is not an AHI.</p>
          <p class="paper__fine">{COPY.notMedical} Short audio clips of each flagged event are stored on the patient's phone and can be played on request. {COPY.stopBang.credit}</p>
        </section>
        <footer class="paper__foot">Generated by Night Watch (body-signal kit), an open-source wellness app. All processing on-device.</footer>
      </article>
    </main>
  );
}

/* ------------------------------------------------------------------ Screening */

function ScreeningView({ onBack }: { onBack(): void }) {
  const [scr, setScr] = useState<Screening>(loadScreening);
  const update = (next: Screening) => { setScr(next); saveScreening(next); };
  const toggle = (id: string) => update({ ...scr, signs: scr.signs.includes(id) ? scr.signs.filter((x) => x !== id) : [...scr.signs, id] });
  return (
    <main class="screen">
      <header class="bar">
        <button class="link" onClick={onBack}>Back</button>
        <span class="osd-text">SCREENING</span>
        <span />
      </header>
      <h1 class="title title--sm">{COPY.signposting.title}</h1>
      {COPY.signposting.body.map((p, i) => <p key={i} class={i === 0 ? 'lede' : 'muted'}>{p}</p>)}
      <p class="cite">{COPY.signposting.source}</p>

      <section class="section" aria-labelledby="signs-h">
        <h2 id="signs-h" class="section__h">Signs that apply to you</h2>
        <ul class="checklist">
          {COPY.signs.map((s) => (
            <li key={s.id}><label><input type="checkbox" checked={scr.signs.includes(s.id)} onChange={() => toggle(s.id)} /><span>{s.text}</span></label></li>
          ))}
        </ul>
        <p class="muted">{COPY.signsNote}</p>
      </section>

      <section class="section" aria-labelledby="sb-h">
        <h2 id="sb-h" class="section__h">{COPY.stopBang.name}</h2>
        <p class="muted">{COPY.stopBang.blurb}</p>
        <a class="btn btn--ghost" href={COPY.stopBang.url} target="_blank" rel="noreferrer">Take STOP-Bang at stopbang.ca ↗</a>
        <label class="field">
          <span>My STOP-Bang score (0 to 8)</span>
          <select value={scr.stopBang ?? ''} onChange={(e) => {
            const v = (e.target as HTMLSelectElement).value;
            update({ ...scr, stopBang: v === '' ? null : Number(v) });
          }}>
            <option value="">Not taken</option>
            {Array.from({ length: 9 }, (_, i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </label>
        {scr.stopBang !== null && (
          <p class={`band band--${scr.stopBang >= 5 ? 'high' : scr.stopBang >= 3 ? 'mid' : 'low'}`}>
            {scr.stopBang >= 5 ? 'High risk band (5 to 8) on the official scale. Please talk to a doctor.' : scr.stopBang >= 3 ? 'Intermediate risk band (3 to 4) on the official scale. Worth raising with a doctor, with your tape.' : 'Low risk band (0 to 2) on the official scale. If you still have the signs above, mention them to a doctor.'}
          </p>
        )}
        <p class="cite">{COPY.stopBang.credit}</p>
      </section>
      <p class="fineprint">Your answers stay in this browser and appear on the printed summary.</p>
    </main>
  );
}

/* ------------------------------------------------------------------ utils */

function useClock(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  return now;
}

render(<App />, document.getElementById('app')!);
