import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  openLocalStore, startSession, SensorError,
  type LocalStore, type PulseFrame, type RunningSession, type CameraFrame, type StoredSession,
} from '@bsk/engine';
import { secondHeartbeat, type HeartSummary, type Placement } from './app';
import { Coach, SCRIPT, type CoachState } from './coach';
import { drawIntroGhost, drawTraces, type TraceData } from './trace';
import { Thump } from './sound';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/geist/400.css';
import '@fontsource/geist/500.css';
import '@fontsource/geist-mono/400.css';
import './styles.css';

type Screen =
  | { name: 'home' }
  | { name: 'setup' }
  | { name: 'session'; mode: 'live' | 'demo'; placement: Placement }
  | { name: 'result'; session: StoredSession<HeartSummary> }
  | { name: 'history' };

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [store, setStore] = useState<LocalStore | null>(null);
  const [about, setAbout] = useState(false);
  useEffect(() => { void openLocalStore('second-heartbeat').then(setStore); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [screen.name]);

  return (
    <>
      {screen.name === 'home' && (
        <Home
          onStart={() => setScreen({ name: 'setup' })}
          onDemo={() => setScreen({ name: 'session', mode: 'demo', placement: 'finger' })}
          onHistory={() => setScreen({ name: 'history' })}
          onAbout={() => setAbout(true)}
        />
      )}
      {screen.name === 'setup' && (
        <Setup
          onBack={() => setScreen({ name: 'home' })}
          onGo={(placement) => setScreen({ name: 'session', mode: 'live', placement })}
          onDemo={() => setScreen({ name: 'session', mode: 'demo', placement: 'finger' })}
          onAbout={() => setAbout(true)}
        />
      )}
      {screen.name === 'session' && (
        <Session
          key={screen.mode + screen.placement}
          mode={screen.mode}
          placement={screen.placement}
          store={store}
          onCancel={() => setScreen({ name: 'home' })}
          onDemo={() => setScreen({ name: 'session', mode: 'demo', placement: 'finger' })}
          onDone={(session) => setScreen({ name: 'result', session })}
        />
      )}
      {screen.name === 'result' && (
        <Result
          session={screen.session}
          onAgain={() => setScreen({ name: 'setup' })}
          onHome={() => setScreen({ name: 'home' })}
          onHistory={() => setScreen({ name: 'history' })}
          onAbout={() => setAbout(true)}
        />
      )}
      {screen.name === 'history' && (
        <History store={store} onBack={() => setScreen({ name: 'home' })} onOpen={(s) => setScreen({ name: 'result', session: s })} />
      )}
      {about && <About onClose={() => setAbout(false)} />}
    </>
  );
}

/* ---------------------------------------------------------------- Home */

function Home(p: { onStart(): void; onDemo(): void; onHistory(): void; onAbout(): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (reducedMotion()) { if (canvas.current) drawIntroGhost(canvas.current, 3, 64); return; }
    let raf = 0; const t0 = performance.now();
    const loop = () => { if (canvas.current) drawIntroGhost(canvas.current, (performance.now() - t0) / 1000, 64); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <main class="screen home">
      <header class="topbar">
        <span class="wordmark">Second Heartbeat</span>
        <button class="link" onClick={p.onAbout}>How it works</button>
      </header>
      <section class="hero">
        <canvas ref={canvas} class="trace trace--intro" aria-hidden="true" />
        <h1 class="display">Something else's heart is in the room.</h1>
        <p class="display display--sub">Slow down until you match it.</p>
        <p class="lede">
          A two-minute calm-down. Your phone camera reads your pulse through your fingertip. A second, slower
          heartbeat appears. Breathe with it, and watch your own heart drift into step.
        </p>
      </section>
      <div class="actions">
        <button class="btn btn--primary" onClick={p.onStart}>Start with my camera</button>
        <button class="btn btn--ghost" onClick={p.onDemo}>Watch a demo heart</button>
      </div>
      <ul class="facts" aria-label="At a glance">
        <li><strong>2 min 40 s</strong><span>20 s listen, 2 min breathe, 20 s listen</span></li>
        <li><strong>On-device</strong><span>No video or numbers leave your phone</span></li>
        <li><strong>Not medical</strong><span>A wellness exercise with an honest estimate</span></li>
      </ul>
      <footer class="foot">
        <button class="link" onClick={p.onHistory}>Past sessions</button>
        <span aria-hidden="true">·</span>
        <a class="link" href="https://github.com/saurabh4269/body-signal-kit" target="_blank" rel="noreferrer">Source</a>
      </footer>
    </main>
  );
}

/* ---------------------------------------------------------------- Setup */

function Setup(p: { onBack(): void; onGo(pl: Placement): void; onDemo(): void; onAbout(): void }) {
  const [placement, setPlacement] = useState<Placement>(isProbablyPhone() ? 'finger' : 'face');
  return (
    <main class="screen setup">
      <header class="topbar">
        <button class="link" onClick={p.onBack}>Back</button>
        <span class="wordmark">Before you start</span>
        <span />
      </header>
      <fieldset class="choice" aria-label="How to read your pulse">
        <label class={`option ${placement === 'finger' ? 'is-on' : ''}`}>
          <input type="radio" name="pl" checked={placement === 'finger'} onChange={() => setPlacement('finger')} />
          <span class="option__title">Fingertip on the back camera</span>
          <span class="option__note">Most reliable. Uses the flashlight when your browser allows it.</span>
        </label>
        <label class={`option ${placement === 'face' ? 'is-on' : ''}`}>
          <input type="radio" name="pl" checked={placement === 'face'} onChange={() => setPlacement('face')} />
          <span class="option__title">Face in the front camera <em>beta</em></span>
          <span class="option__note">For laptops. Needs bright, even light and a very still head. Less accurate.</span>
        </label>
      </fieldset>
      {placement === 'finger' ? (
        <ol class="steps">
          <li>Sit down and rest your hand on a table.</li>
          <li>Rest the pad of your index finger over the back camera <em>and</em> the flash. Touch lightly; pressing hard blocks the pulse.</li>
          <li>The screen turns red when it can see through your finger. Keep still.</li>
        </ol>
      ) : (
        <ol class="steps">
          <li>Face a window or lamp so your face is evenly lit.</li>
          <li>Fill the oval with your forehead and cheeks. Rest your elbows.</li>
          <li>Keep your head still and do not talk.</li>
        </ol>
      )}
      <p class="fine">Your browser will ask for the camera. Frames are reduced to three colour numbers on your phone, then discarded.</p>
      <div class="actions">
        <button class="btn btn--primary" onClick={() => p.onGo(placement)}>Open the camera</button>
        <button class="btn btn--ghost" onClick={p.onDemo}>No camera? Watch a demo heart</button>
      </div>
      <button class="link center" onClick={p.onAbout}>How accurate is this?</button>
    </main>
  );
}

function isProbablyPhone() { return window.matchMedia?.('(pointer: coarse)').matches ?? false; }

/* ---------------------------------------------------------------- Session */

function Session(p: {
  mode: 'live' | 'demo'; placement: Placement; store: LocalStore | null;
  onCancel(): void; onDemo(): void; onDone(s: StoredSession<HeartSummary>): void;
}) {
  const [frame, setFrame] = useState<PulseFrame | null>(null);
  const [state, setState] = useState<CoachState | null>(null);
  const [error, setError] = useState<SensorError | null>(null);
  const [starting, setStarting] = useState(true);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [sound, setSound] = useState(false);
  const [ff, setFf] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const data = useRef<TraceData>({ wave: [], phantomBeats: [], phantomBpm: null, now: 0, inStep: false });
  const session = useRef<RunningSession<CameraFrame, HeartSummary> | null>(null);
  const thump = useRef<Thump | null>(null);
  const lastBeats = useRef(0);
  const reduced = useMemo(reducedMotion, []);

  useEffect(() => {
    let cancelled = false;
    const coach = new Coach();
    let lastUi = 0;
    let finished = false;

    const finish = async () => {
      if (finished || !session.current) return; finished = true;
      const rec = await session.current.stop();
      const s = coach.state;
      rec.summary = { before: s.before?.bpm ?? null, after: s.after?.bpm ?? null, timeInStep: s.timeInStep, steps: s.steps, placement: p.placement };
      const stored: StoredSession<HeartSummary> = { id: rec.id, app: rec.app, mode: rec.mode, startedAt: rec.startedAt, endedAt: rec.endedAt, summary: rec.summary };
      await p.store?.putSession(stored).catch(() => undefined);
      p.onDone(stored);
    };

    startSession(secondHeartbeat, p.mode, p.placement, {
      onOutput(f) {
        const s = coach.update(f.t, f);
        const d = data.current;
        d.wave.push([s.t, f.shape]);
        if (d.wave.length > 400) d.wave.splice(0, d.wave.length - 400);
        d.now = s.t; d.phantomBeats = s.phantomBeats; d.phantomBpm = s.phantomBpm; d.inStep = s.inStep;
        if (s.phantomBeats.length !== lastBeats.current) {
          lastBeats.current = s.phantomBeats.length;
          thump.current?.beat(s.inStep);
        }
        if (s.phase === 'done') { void finish(); return; }
        if (s.t - lastUi > 0.2) { lastUi = s.t; setFrame(f); setState(s); }
      },
    }).then((run) => {
      if (cancelled) { void run.stop(); return; }
      session.current = run;
      setStarting(false);
      const src = run.source as { video?: HTMLVideoElement; torchSupported?: boolean };
      if (src.video && preview.current) { src.video.className = 'preview__video'; preview.current.appendChild(src.video); }
      if (p.mode === 'live' && p.placement === 'finger') setTorch(!!src.torchSupported);
    }).catch((e: SensorError) => { if (!cancelled) { setError(e); setStarting(false); } });

    let raf = 0;
    const loop = () => { if (canvas.current) drawTraces(canvas.current, data.current, reduced); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelled = true; cancelAnimationFrame(raf);
      if (!finished) void session.current?.stop();
      thump.current?.close();
    };
  }, []);

  const toggleFf = () => {
    const src = session.current?.source as { setSpeed?: (n: number) => void } | undefined;
    const next = !ff; setFf(next); src?.setSpeed?.(next ? 8 : 1);
  };

  const toggleSound = () => {
    if (!thump.current) thump.current = new Thump();
    const next = !sound; setSound(next); thump.current.setEnabled(next);
  };

  if (error) {
    return (
      <main class="screen center-col">
        <div class="card card--warn" role="alert">
          <h2>The camera did not open</h2>
          <p>{error.message}</p>
          {error.code === 'denied' && <p class="fine">To try again, allow camera access for this site in your browser settings, then reload.</p>}
          {error.code === 'insecure' && <p class="fine">Camera access needs a secure (https) page.</p>}
        </div>
        <div class="actions">
          <button class="btn btn--primary" onClick={p.onDemo}>Watch the demo heart instead</button>
          <button class="btn btn--ghost" onClick={p.onCancel}>Back</button>
        </div>
      </main>
    );
  }

  const s = state;
  const phase = s?.phase ?? 'baseline';
  const you = frame?.bpm ?? null;
  const label = frame?.label ?? 'searching';
  const total = SCRIPT.baseline + SCRIPT.paced + SCRIPT.after;
  const elapsed = Math.min(total, s?.t ?? 0);

  return (
    <main class={`screen session phase-${phase} ${s?.inStep ? 'is-instep' : ''}`}>
      <header class="topbar">
        <button class="link" onClick={p.onCancel}>End</button>
        <span class="wordmark">{p.mode === 'demo' ? 'Demo heart' : p.placement === 'finger' ? 'Fingertip' : 'Face (beta)'}</span>
        <button class="link" onClick={toggleSound} aria-pressed={sound}>{sound ? 'Sound on' : 'Sound off'}</button>
      </header>

      <Phases phase={phase} elapsed={elapsed} />

      <section class="readouts" aria-live="polite">
        <div class="readout readout--you">
          <span class="readout__label">You</span>
          <span class={`readout__num ${you === null ? 'is-empty' : ''}`}>{you ?? (frame?.bpmRaw && label !== 'searching' ? '··' : '—')}</span>
          <span class="readout__unit">bpm</span>
          <Quality label={label} quality={frame?.quality ?? 0} />
        </div>
        <div class={`readout readout--ghost ${s?.phantomBpm ? '' : 'is-hidden'}`} aria-hidden={!s?.phantomBpm}>
          <span class="readout__label">The other</span>
          <span class="readout__num">{s?.phantomBpm ?? '—'}</span>
          <span class="readout__unit">bpm</span>
          <span class="readout__meta">{s?.inStep ? 'in step' : s?.gap != null ? `${Math.abs(Math.round(s.gap))} apart` : ' '}</span>
        </div>
      </section>

      <div class="stage">
        <canvas ref={canvas} class="trace" role="img" aria-label="Your pulse wave in red, the other heartbeat in pale blue" />
        {p.mode === 'live' && (
          <div ref={preview} class={`preview preview--${p.placement}`} aria-hidden="true">
            {p.placement === 'face' && <div class="preview__oval" />}
          </div>
        )}
      </div>

      <div class="breath-slot">
        {phase === 'paced' && s?.breath
          ? <BreathGuide inhale={s.breath.inhale} progress={s.breath.progress} left={s.breath.secondsLeft} reduced={reduced} />
          : <div class="breath-slot__still" aria-hidden="true">{phase === 'baseline' ? 'Rest. Breathe as you normally do.' : phase === 'after' ? 'Breathe normally.' : ''}</div>}
      </div>

      <p class="line" aria-live="polite">{starting ? 'Opening the camera…' : frame?.hints[0] && phase !== 'paced' ? frame.hints[0] : s?.line ?? 'Finding your pulse.'}</p>
      {phase === 'paced' && frame?.hints[0] && frame.label !== 'good' && <p class="hint">{frame.hints[0]}</p>}
      {torch === false && <p class="hint">This browser cannot switch on the flashlight. Sit near a bright lamp, or try face mode.</p>}
      {p.mode === 'demo' && (
        <div class="demo-note">
          <p class="hint">Demo: a synthetic fingertip signal runs through the same pipeline as your camera would. It includes a hand twitch at 9 s.</p>
          <button class="btn btn--ghost btn--small" onClick={toggleFf} aria-pressed={ff}>{ff ? 'Back to real time' : 'Fast-forward ▶▶ 8×'}</button>
        </div>
      )}
    </main>
  );
}

function Phases({ phase, elapsed }: { phase: string; elapsed: number }) {
  const parts = [
    { id: 'baseline', name: 'Before', len: SCRIPT.baseline, start: 0 },
    { id: 'paced', name: 'Breathe with it', len: SCRIPT.paced, start: SCRIPT.baseline },
    { id: 'after', name: 'After', len: SCRIPT.after, start: SCRIPT.baseline + SCRIPT.paced },
  ];
  return (
    <ol class="phases" aria-label="Session progress">
      {parts.map((x) => {
        const f = Math.max(0, Math.min(1, (elapsed - x.start) / x.len));
        return (
          <li key={x.id} class={phase === x.id ? 'is-now' : ''} style={{ flexGrow: x.len }}>
            <span class="phases__bar"><span style={{ transform: `scaleX(${f})` }} /></span>
            <span class="phases__name">{x.name}{phase === x.id ? ` · ${Math.max(0, Math.ceil(x.start + x.len - elapsed))} s` : ''}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Quality({ label, quality }: { label: string; quality: number }) {
  const text = label === 'searching' ? 'reading' : label;
  return (
    <span class={`quality quality--${label}`} title={`Signal quality ${Math.round(quality * 100)}%`}>
      <span class="quality__dot" aria-hidden="true" />signal {text}
    </span>
  );
}

function BreathGuide({ inhale, progress, left, reduced }: { inhale: boolean; progress: number; left: number; reduced: boolean }) {
  // Ease the size so it feels like lungs, not a metronome.
  const e = 0.5 - 0.5 * Math.cos(Math.PI * progress);
  const scale = inhale ? 0.55 + 0.45 * e : 1 - 0.45 * e;
  return (
    <div class="breath" aria-live="off">
      <div class="breath__box"><div class="breath__ring" style={reduced ? { opacity: inhale ? 1 : 0.45 } : { transform: `scale(${scale})` }} /></div>
      <div class="breath__text">
        <span>{inhale ? 'Breathe in' : 'Breathe out'}</span>
        <span class="breath__count">{left}</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Result */

function Result(p: { session: StoredSession<HeartSummary>; onAgain(): void; onHome(): void; onHistory(): void; onAbout(): void }) {
  const { before, after, timeInStep, steps } = p.session.summary;
  const diff = before !== null && after !== null ? after - before : null;
  return (
    <main class="screen result">
      <header class="topbar">
        <button class="link" onClick={p.onHome}>Home</button>
        <span class="wordmark">{p.session.mode === 'demo' ? 'Demo result' : 'Your session'}</span>
        <button class="link" onClick={p.onHistory}>History</button>
      </header>
      <h1 class="display">{diff !== null && diff <= -3 ? 'It let you go.' : diff !== null ? 'It is still out there.' : 'Too faint to tell.'}</h1>
      <div class="compare">
        <div><span class="compare__label">Before</span><span class="compare__num">{before ?? '—'}</span><span class="compare__unit">bpm</span></div>
        <div class="compare__arrow" aria-hidden="true">→</div>
        <div><span class="compare__label">After</span><span class="compare__num">{after ?? '—'}</span><span class="compare__unit">bpm</span></div>
      </div>
      <p class="lede">
        {diff === null
          ? 'We could not get a clean enough signal before and after to compare. That happens with movement, pressure or dim light. Try again with a lighter touch.'
          : diff < 0
            ? `Your pulse settled ${Math.abs(diff)} bpm lower after two minutes of slow breathing. You were in step with the other heart for ${timeInStep} seconds${steps ? `, and it slowed ${steps} ${steps === 1 ? 'time' : 'times'} for you` : ''}.`
            : `Your pulse did not drop this time (${diff >= 0 ? '+' : ''}${diff} bpm). Coffee, talking, posture and a short session all count. Slow breathing still helps most people feel calmer.`}
      </p>
      <div class="card">
        <h2>How much to trust this</h2>
        <p>Camera pulse readings are estimates. In studies, a steady fingertip at rest is often within a few beats per minute of a medical sensor. Movement, pressing hard, cold hands and dim light make them worse. Compare the trend over several sessions, not one number.</p>
        <button class="link" onClick={p.onAbout}>Method and limits</button>
      </div>
      <div class="actions">
        <button class="btn btn--primary" onClick={p.onAgain}>{p.session.mode === 'demo' ? 'Try it with my camera' : 'Again'}</button>
        <button class="btn btn--ghost" onClick={p.onHome}>Done</button>
      </div>
    </main>
  );
}

/* ---------------------------------------------------------------- History */

function History(p: { store: LocalStore | null; onBack(): void; onOpen(s: StoredSession<HeartSummary>): void }) {
  const [items, setItems] = useState<StoredSession<HeartSummary>[] | null>(null);
  const load = () => { void p.store?.listSessions<HeartSummary>('second-heartbeat').then(setItems); };
  useEffect(load, [p.store]);
  const clear = async () => {
    if (!confirm('Delete every saved session on this device?')) return;
    await p.store?.clear(); load();
  };
  return (
    <main class="screen history">
      <header class="topbar">
        <button class="link" onClick={p.onBack}>Back</button>
        <span class="wordmark">Past sessions</span>
        <span />
      </header>
      {items === null && <p class="lede">Loading…</p>}
      {items?.length === 0 && (
        <div class="empty">
          <p class="display display--sub">Nothing here yet.</p>
          <p class="lede">Sessions you finish are saved on this device only.</p>
        </div>
      )}
      {!!items?.length && (
        <ul class="list">
          {items.map((s) => (
            <li key={s.id}>
              <button class="row" onClick={() => p.onOpen(s)}>
                <span class="row__date">{new Date(s.startedAt).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{s.mode === 'demo' ? ' · demo' : ''}</span>
                <span class="row__nums">{s.summary.before ?? '—'} → {s.summary.after ?? '—'} <small>bpm</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {p.store && !p.store.persistent && <p class="fine">This browser is not keeping data (private mode). Sessions disappear when you close the tab.</p>}
      {!!items?.length && <button class="btn btn--ghost" onClick={clear}>Delete all sessions</button>}
    </main>
  );
}

/* ---------------------------------------------------------------- About */

function About({ onClose }: { onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    d.showModal?.();
    const onCancel = (e: Event) => { e.preventDefault(); onClose(); };
    d.addEventListener('cancel', onCancel);
    return () => d.removeEventListener('cancel', onCancel);
  }, []);
  return (
    <dialog ref={ref} class="sheet" aria-labelledby="about-title" onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div class="sheet__body">
        <h2 id="about-title">How it works</h2>
        <p>Each heartbeat pushes a little more blood into your fingertip, which absorbs a little more light. The camera sees this as a tiny dip in brightness, mostly in the green channel. This is photoplethysmography (PPG), the same principle as a smartwatch sensor.</p>
        <p>On your phone, each frame is reduced to its average colour. The signal is resampled to 30 per second, band-pass filtered to 42–210 bpm, and each beat is found as a peak. Your rate is the median time between beats, checked against the strongest frequency in the last 10 seconds. If the two disagree, or your finger moves, we show a dash instead of a guess.</p>
        <h3>The other heart</h3>
        <p>It appears about 8 bpm below your resting pulse and beats with a slow breathing guide: 4 seconds in, 6 seconds out, about six breaths a minute. Breathing at this pace makes heart rate rise and fall with each breath and, for most people, settle lower. When you stay within 3 bpm of it for 10 seconds, it slows by 2 more.</p>
        <h3>Limits</h3>
        <ul>
          <li>An estimate, not a medical measurement. It cannot detect arrhythmias such as atrial fibrillation, and it does not measure blood oxygen.</li>
          <li>Face mode is a beta. It is much less reliable than a fingertip.</li>
          <li>If you have chest pain, fainting, or a racing or irregular heartbeat that worries you, contact a doctor or emergency services, not an app.</li>
        </ul>
        <h3>Privacy</h3>
        <p>Video never leaves your device and is never stored. Session results are saved in this browser only. There is no account and no analytics.</p>
        <button class="btn btn--primary" onClick={onClose}>Close</button>
      </div>
    </dialog>
  );
}

render(<App />, document.getElementById('app')!);
