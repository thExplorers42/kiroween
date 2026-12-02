import { render, type ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  openLocalStore, startSession, SensorError,
  type LocalStore, type PulseFrame, type RunningSession, type CameraFrame, type StoredSession,
} from '@bsk/engine';
import { secondHeartbeat, type HeartSummary, type Placement } from './app';
import { Coach, SCRIPT, type CoachState, type Phase } from './coach';
import {
  bandsAhead, contactOf, dialPosition, ExcerptBuffer, PAPER, phantomShape, separationFor, speedFactor, Tape, type Contact,
} from './paper';
import { drawDial, drawRecorder, readPalette, type Palette } from './recorder';
import { TornStrip } from './TornStrip';
import { Thump } from './sound';
import '@fontsource/ibm-plex-sans-condensed/latin-400.css';
import '@fontsource/ibm-plex-sans-condensed/latin-500.css';
import '@fontsource/ibm-plex-sans-condensed/latin-600.css';
import '@fontsource/martian-mono/latin-400.css';
import '@fontsource/martian-mono/latin-500.css';
import './styles.css';

type Screen =
  | { name: 'home' }
  | { name: 'setup' }
  | { name: 'session'; mode: 'live' | 'demo'; placement: Placement }
  | { name: 'result'; session: StoredSession<HeartSummary> }
  | { name: 'history' };

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const SOURCE_URL = 'https://github.com/thExplorers42/body-signal-kit';

/** Canvas colours come from the CSS tokens; re-read them when the night paper switches. */
function usePalette(): () => Palette & { face: string; text: string; needle: string } {
  const cache = useRef<(Palette & { face: string; text: string; needle: string }) | null>(null);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const reset = () => { cache.current = null; };
    mq?.addEventListener?.('change', reset);
    return () => mq?.removeEventListener?.('change', reset);
  }, []);
  return () => {
    if (!cache.current) {
      const root = document.documentElement, css = getComputedStyle(root);
      cache.current = {
        ...readPalette(root),
        face: css.getPropertyValue('--paper').trim(),
        text: css.getPropertyValue('--on-paper').trim(),
        needle: css.getPropertyValue('--key-red-2').trim(),
      };
    }
    return cache.current;
  };
}

function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [store, setStore] = useState<LocalStore | null>(null);
  const [about, setAbout] = useState(false);
  useEffect(() => { void openLocalStore('second-heartbeat').then(setStore); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [screen.name]);
  const demo = () => setScreen({ name: 'session', mode: 'demo', placement: 'finger' });

  return (
    <>
      {screen.name === 'home' && (
        <Home onStart={() => setScreen({ name: 'setup' })} onDemo={demo}
          onHistory={() => setScreen({ name: 'history' })} onAbout={() => setAbout(true)} />
      )}
      {screen.name === 'setup' && (
        <Setup onBack={() => setScreen({ name: 'home' })}
          onGo={(placement) => setScreen({ name: 'session', mode: 'live', placement })}
          onDemo={demo} onAbout={() => setAbout(true)} />
      )}
      {screen.name === 'session' && (
        <Session key={screen.mode + screen.placement} mode={screen.mode} placement={screen.placement} store={store}
          onCancel={() => setScreen({ name: 'home' })} onDemo={demo}
          onDone={(session) => setScreen({ name: 'result', session })} />
      )}
      {screen.name === 'result' && (
        <Result session={screen.session} onAgain={() => setScreen(screen.session.mode === 'demo' ? { name: 'setup' } : { name: 'session', mode: 'live', placement: screen.session.summary.placement })}
          onHome={() => setScreen({ name: 'home' })} onHistory={() => setScreen({ name: 'history' })} onAbout={() => setAbout(true)} />
      )}
      {screen.name === 'history' && (
        <History store={store} onBack={() => setScreen({ name: 'home' })} onDemo={demo}
          onOpen={(s) => setScreen({ name: 'result', session: s })} />
      )}
      {about && <About onClose={() => setAbout(false)} />}
    </>
  );
}

/* ---------------------------------------------------------------- shared bits */

function Plate(p: { left?: ComponentChildren; name: string; sub?: string; right?: ComponentChildren }) {
  return (
    <header class="plate">
      <span>{p.left}</span>
      <span class="plate__name">{p.name}{p.sub && <small>{p.sub}</small>}</span>
      <span>{p.right}</span>
    </header>
  );
}

/** A still paper window: the error, empty and idle states. */
function StillPaper({ banner, pens = true }: { banner: string; pens?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const palette = usePalette();
  useEffect(() => {
    const draw = () => {
      if (!ref.current) return;
      const tape = new Tape();
      for (let i = 0; i < 12; i++) { tape.advance(1, 1); tape.mark('sec'); }
      drawRecorder(ref.current, { tape, view: tape.paper, pens, contact: 0, bands: null, banner }, palette());
    };
    draw();
    const ro = new ResizeObserver(draw); if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [banner]);
  return <div class="window window--still"><canvas ref={ref} aria-hidden="true" /></div>;
}

/* ---------------------------------------------------------------- Home */

function Home(p: { onStart(): void; onDemo(): void; onHistory(): void; onAbout(): void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const palette = usePalette();
  useEffect(() => {
    // The recorder idles: pen 2 writes the other heart at 64 bpm; pen 1 is lifted, waiting for you.
    const tape = new Tape(); const bpm = 64; let phi = 0.2, t = 0;
    tape.mark('stamp', 'PEN 2 · 64 BPM');
    const feed = (dt: number) => {
      t += dt; tape.advance(dt, 1); phi += dt * bpm / 60;
      tape.writeOther(phantomShape((phi % 1) * 60 / bpm), 0, 1);
      tape.writeYou(0, 0);
      if (Math.floor(t) !== Math.floor(t - dt)) tape.mark('sec');
      tape.trim();
    };
    for (let i = 0; i < 60 * 9; i++) feed(1 / 60);
    const draw = () => canvas.current && drawRecorder(canvas.current, { tape, view: tape.paper, pens: true, contact: 0, bands: null }, palette());
    if (reducedMotion()) { draw(); const ro = new ResizeObserver(draw); if (canvas.current) ro.observe(canvas.current); return () => ro.disconnect(); }
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!document.hidden) { feed(dt); draw(); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <main class="screen home">
      <Plate name="Second Heartbeat" sub="Chart recorder" right={<button class="plate__btn" onClick={p.onAbout}>How it works</button>} />
      <div class="window window--home">
        <canvas ref={canvas} role="img" aria-label="Chart paper. Pen 2 is already writing a slow heartbeat. Pen 1, yours, is lifted." />
      </div>
      <h1 class="h1">Something else's heart is in the room.</h1>
      <p class="sub">Slow down until you match it.</p>
      <p class="lede">
        A two-minute calm-down. Your phone camera reads your pulse through your fingertip, and pen 1 writes it beside the
        other heart. Breathe with the paper, and watch the two traces drift together.
      </p>
      <div class="keys">
        <button class="key key--red" onClick={p.onStart}>Start with my camera</button>
        <button class="key" onClick={p.onDemo}>Run the demo heart</button>
      </div>
      <ul class="spec" aria-label="At a glance">
        <li><strong>2 min 40 s</strong><span>20 s listen, 2 min breathe, 20 s listen</span></li>
        <li><strong>On this phone</strong><span>No video or numbers leave it</span></li>
        <li><strong>Not medical</strong><span>A wellness exercise with an honest estimate</span></li>
      </ul>
      <footer class="foot">
        <button class="link" onClick={p.onHistory}>Past strips</button>
        <a class="link" href={SOURCE_URL} target="_blank" rel="noreferrer">Source</a>
      </footer>
    </main>
  );
}

/* ---------------------------------------------------------------- Setup */

function Setup(p: { onBack(): void; onGo(pl: Placement): void; onDemo(): void; onAbout(): void }) {
  const [placement, setPlacement] = useState<Placement>(isProbablyPhone() ? 'finger' : 'face');
  return (
    <main class="screen setup">
      <Plate left={<button class="plate__btn" onClick={p.onBack}>Back</button>} name="Before you start" />
      <fieldset class="choose">
        <legend class="label">How to read your pulse</legend>
        <label class="choice">
          <input type="radio" name="pl" checked={placement === 'finger'} onChange={() => setPlacement('finger')} />
          <span class="choice__top"><span class={`lamp ${placement === 'finger' ? 'is-on' : ''}`} aria-hidden="true" />Fingertip</span>
          <span class="choice__note">Back camera. Most reliable.</span>
        </label>
        <label class="choice">
          <input type="radio" name="pl" checked={placement === 'face'} onChange={() => setPlacement('face')} />
          <span class="choice__top"><span class={`lamp ${placement === 'face' ? 'is-on' : ''}`} aria-hidden="true" />Face <span class="beta">Beta</span></span>
          <span class="choice__note">Front camera. Less accurate than a fingertip.</span>
        </label>
      </fieldset>
      <div class="guide">
        {placement === 'finger' ? <FingerGuide /> : <FaceGuide />}
        {placement === 'finger' ? (
          <ol class="steps">
            <li>Sit down and rest your hand on a table.</li>
            <li>Rest the pad of your index finger over the back camera and the flash. Touch lightly.</li>
            <li>Keep still. Pen 1 touches down when it can see your pulse.</li>
          </ol>
        ) : (
          <ol class="steps">
            <li>Face a window or lamp so your face is evenly lit.</li>
            <li>Fill the oval with your forehead. Rest your elbows.</li>
            <li>Keep your head still and do not talk.</li>
          </ol>
        )}
      </div>
      <p class="fine">Your browser will ask for the camera. Each frame is reduced to three colour numbers on your phone, then discarded.</p>
      <div class="keys">
        <button class="key key--red" onClick={() => p.onGo(placement)}>Open the camera</button>
        <button class="key" onClick={p.onDemo}>No camera? Run the demo heart</button>
      </div>
      <footer class="foot"><button class="link" onClick={p.onAbout}>How accurate is this?</button></footer>
    </main>
  );
}

function FingerGuide() {
  return (
    <svg viewBox="0 0 112 150" role="img" aria-label="The back of a phone with a fingertip resting over the camera and the flash">
      <rect class="g-line" x="14" y="4" width="84" height="142" rx="14" />
      <rect class="g-line" x="22" y="12" width="40" height="40" rx="9" />
      <circle class="g-line" cx="34" cy="26" r="7" />
      <circle class="g-dot" cx="51" cy="26" r="3" />
      <circle class="g-line" cx="34" cy="42" r="5" />
      <path class="g-finger" d="M24 74 C18 50 20 14 38 12 C56 10 58 46 52 74 Z" />
      <text class="g-text" x="60" y="70">fingertip</text>
      <text class="g-text" x="60" y="80">covers both</text>
    </svg>
  );
}

function FaceGuide() {
  return (
    <svg viewBox="0 0 112 150" role="img" aria-label="An oval face outline with the forehead area marked">
      <ellipse class="g-line" cx="56" cy="76" rx="36" ry="50" />
      <rect class="g-finger" x="38" y="40" width="36" height="16" rx="3" />
      <text class="g-text" x="56" y="140" text-anchor="middle">forehead</text>
    </svg>
  );
}

function isProbablyPhone() { return window.matchMedia?.('(pointer: coarse)').matches ?? false; }

/* ---------------------------------------------------------------- Session */

interface Live {
  tape: Tape;
  prevP: number; curP: number; lastWall: number; interval: number;
  phase: Phase; tPaced: number; contact: Contact;
}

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
  const [spoken, setSpoken] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const dial = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const live = useRef<Live>({ tape: new Tape(), prevP: 0, curP: 0, lastWall: 0, interval: 33, phase: 'baseline', tPaced: -SCRIPT.baseline, contact: 0 });
  const session = useRef<RunningSession<CameraFrame, HeartSummary> | null>(null);
  const thump = useRef<Thump | null>(null);
  const reduced = useMemo(reducedMotion, []);
  const palette = usePalette();

  useEffect(() => {
    let cancelled = false, finished = false;
    const coach = new Coach();
    const L = live.current, tape = L.tape;
    const ex = { before: new ExcerptBuffer(), paced: new ExcerptBuffer(), pacedOther: new ExcerptBuffer(), after: new ExcerptBuffer() };
    let lastT = 0, lastUi = 0, lastSpoken = -10, lastPhase: Phase | null = null, lastInhale: boolean | null = null;
    let lastPhantom: number | null = null, phantomStart: number | null = null, nextPrint = 10, beats = 0;
    let sep = 1, otherAlpha = 0;

    const finish = async () => {
      if (finished || !session.current) return; finished = true;
      const rec = await session.current.stop();
      const s = coach.state;
      const paced = ex.paced.take();
      rec.summary = {
        before: s.before?.bpm ?? null, after: s.after?.bpm ?? null, timeInStep: s.timeInStep, steps: s.steps, placement: p.placement,
        phantomStart, phantomEnd: s.phantomBpm,
        excerpt: { fs: 30, before: ex.before.take(), paced, pacedOther: paced.length ? ex.pacedOther.take().map((v) => v ?? 0.35) : [], after: ex.after.take() },
      };
      const stored: StoredSession<HeartSummary> = { id: rec.id, app: rec.app, mode: rec.mode, startedAt: rec.startedAt, endedAt: rec.endedAt, summary: rec.summary };
      await p.store?.putSession(stored).catch(() => undefined);
      p.onDone(stored);
    };

    startSession(secondHeartbeat, p.mode, p.placement, {
      onOutput(f) {
        const s = coach.update(f.t, f);
        const dt = Math.max(0, s.t - lastT); lastT = s.t;
        const tPaced = s.t - SCRIPT.baseline;
        const contact = contactOf(f.label);

        // Feed the paper at the breathing speed, then write both pens at the new position.
        tape.advance(dt, speedFactor(s.phase, tPaced));
        if (s.phase !== lastPhase) {
          tape.mark('stamp', s.phase === 'baseline' ? 'BEFORE · 20 S' : s.phase === 'paced' ? 'PACED 6/MIN' : s.phase === 'after' ? 'AFTER · 20 S' : 'END');
          lastPhase = s.phase;
        }
        if (Math.floor(s.t) !== Math.floor(s.t - dt)) tape.mark('sec');
        if (s.breath && s.breath.inhale !== lastInhale) { tape.mark(s.breath.inhale ? 'in' : 'out'); lastInhale = s.breath.inhale; }
        if (!s.breath) lastInhale = null;
        if (s.t >= nextPrint) { nextPrint += 10; if (f.bpm !== null) tape.mark('stamp', `${f.bpm} BPM`); }
        if (s.phantomBpm !== null && s.phantomBpm !== lastPhantom) {
          tape.mark('stamp', `PEN 2 → ${s.phantomBpm}`);
          if (phantomStart === null) phantomStart = s.phantomBpm;
          lastPhantom = s.phantomBpm;
        }
        tape.writeYou(contact === 0 ? 0 : f.shape, contact);
        if (s.phantomBpm !== null) {
          // Pen 2 drifts onto pen 1's baseline as the gap closes; it fades out after the paced phase.
          if (s.gap !== null) sep += (separationFor(s.gap) - sep) * Math.min(1, dt / 1.2);
          otherAlpha = s.phase === 'paced' ? Math.min(1, otherAlpha + dt / 0.8) : Math.max(0, otherAlpha - dt / 2);
          const lastBeat = s.phantomBeats[s.phantomBeats.length - 1];
          const v = lastBeat === undefined ? 0.35 : phantomShape(s.t - lastBeat);
          tape.writeOther(v, sep, otherAlpha);
          if (s.phase === 'paced') ex.pacedOther.push(v);
        }
        if (s.phase === 'baseline') ex.before.push(contact ? f.shape : null);
        if (s.phase === 'paced') ex.paced.push(contact ? f.shape : null);
        if (s.phase === 'after') ex.after.push(contact ? f.shape : null);
        tape.trim();

        const now = performance.now();
        if (L.lastWall) L.interval = L.interval * 0.9 + Math.min(200, now - L.lastWall) * 0.1;
        L.prevP = L.curP; L.curP = tape.paper; L.lastWall = now;
        L.phase = s.phase; L.tPaced = tPaced; L.contact = contact;

        if (s.phantomBeats.length !== beats) { beats = s.phantomBeats.length; thump.current?.beat(s.inStep); }
        if (s.phase === 'done') { void finish(); return; }
        if (s.t - lastUi > 0.2) { lastUi = s.t; setFrame(f); setState(s); }
        if (s.t - lastSpoken >= 10) {
          lastSpoken = s.t;
          setSpoken(`${phaseName(s.phase)}. Your pulse ${f.bpm ?? 'not read yet'}${s.phantomBpm ? `, the other heart ${s.phantomBpm}` : ''}${s.inStep ? ', in step' : ''}.`);
        }
      },
    }).then((run) => {
      if (cancelled) { void run.stop(); return; }
      session.current = run;
      setStarting(false);
      const src = run.source as { video?: HTMLVideoElement; torchSupported?: boolean };
      if (src.video && preview.current) { src.video.className = 'preview__video'; preview.current.appendChild(src.video); }
      if (p.mode === 'live' && p.placement === 'finger') setTorch(!!src.torchSupported);
    }).catch((e: SensorError) => { if (!cancelled) { setError(e); setStarting(false); } });

    // One loop draws the paper and the dial. Reduced motion: a step once a second.
    let raf = 0, lastDraw = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) return;
      if (reduced && now - lastDraw < 1000) return;
      lastDraw = now;
      const view = reduced ? L.curP : L.prevP + (L.curP - L.prevP) * Math.min(1, (now - L.lastWall) / Math.max(16, L.interval));
      const pal = palette();
      if (canvas.current) {
        drawRecorder(canvas.current, {
          tape, view, pens: true, contact: L.contact,
          bands: L.phase === 'paced' ? bandsAhead(L.curP, L.tPaced, 16) : null,
        }, pal);
      }
      if (dial.current) {
        const f = speedFactor(L.phase, L.tPaced);
        drawDial(dial.current, L.phase === 'paced' ? dialPosition(reduced ? (f > 1 ? PAPER.inhale : PAPER.exhale) : f) : dialPosition(1), pal);
      }
    };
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
      <main class="screen">
        <Plate left={<button class="plate__btn" onClick={p.onCancel}>Back</button>} name="Camera" sub={p.placement === 'face' ? 'Face, beta' : 'Fingertip'} />
        <StillPaper banner="NO SIGNAL" />
        <div class="error-card" role="alert">
          <h1 class="h2">The camera did not open.</h1>
          <p>{error.message}</p>
          {error.code === 'denied' && <p>To try again, allow camera access for this site in your browser settings, then reload. You can still run the demo heart.</p>}
          {error.code === 'unavailable' && <p>No usable camera was found, or another app is using it.</p>}
          {error.code === 'insecure' && <p>Camera access needs a secure (https) page.</p>}
          {error.code === 'unknown' && <p>Another app may be using the camera, or this browser cannot open it. The demo heart runs the same pipeline without a camera.</p>}
        </div>
        <div class="keys">
          <button class="key key--red" onClick={p.onDemo}>Run the demo heart instead</button>
          <button class="key" onClick={p.onCancel}>Back</button>
        </div>
      </main>
    );
  }

  const s = state;
  const phase = s?.phase ?? 'baseline';
  const label = frame?.label ?? 'searching';
  // Face mode (beta) shows a number only on a good signal (requirement 8.2).
  const you = p.placement === 'face' && p.mode === 'live' && label !== 'good' ? null : frame?.bpm ?? null;
  const contact = starting ? 0 : contactOf(label);
  const phaseLeft = s?.phaseLeft ?? SCRIPT.baseline;
  const otherOn = s?.phantomBpm != null && phase !== 'baseline';
  const name = p.mode === 'demo' ? 'Demo heart' : p.placement === 'finger' ? 'Fingertip' : 'Face, beta';

  let line: string;
  if (starting) line = p.mode === 'demo' ? 'Loading the demo heart.' : 'Opening the camera.';
  else if (contact === 0) line = `Pen 1 is lifted. ${sentence(frame?.hints[0] ?? 'Keep your fingertip still and it will touch down')}`;
  else if (phase !== 'paced' && frame?.hints[0] && label !== 'good') line = sentence(frame.hints[0]);
  else line = s?.line ?? 'Finding your pulse.';

  return (
    <main class={`screen screen--session phase-${phase}`}>
      <Plate left={<button class="plate__btn" onClick={p.onCancel}>End</button>} name={name} sub="Chart recorder"
        right={<button class="plate__btn" onClick={toggleSound} aria-pressed={sound}>{sound ? 'Sound on' : 'Sound off'}</button>} />

      <ol class="lamps" aria-label="Session progress">
        {(['baseline', 'paced', 'after'] as const).map((id) => (
          <li key={id} class={phase === id ? 'is-now' : ''} aria-current={phase === id ? 'step' : undefined}>
            <span class={`lamp ${phase === id ? 'is-on' : ''}`} aria-hidden="true" />
            {phaseName(id)}{phase === id ? ` · ${clock(phaseLeft)}` : ''}
          </li>
        ))}
      </ol>

      <section class="reads" aria-label="Readings">
        <div class="read read--you">
          <span class="read__k label"><span class="read__swatch read__swatch--you" />Pen 1 · you</span>
          <span class={`read__n ${you === null ? 'is-empty' : ''}`}>{you ?? '—'}<small>bpm</small></span>
          <span class="read__meta read__k">
            <span class={`lamp ${contact === 1 ? 'is-ok' : contact === 0.5 ? 'is-warn' : ''}`} aria-hidden="true" />
            {contact === 1 ? 'Pen down' : contact === 0.5 ? 'Light contact' : 'Pen lifted'}
          </span>
        </div>
        <div class={`read read--other ${otherOn ? '' : 'is-off'}`}>
          <span class="read__k label">Pen 2 · the other<span class="read__swatch read__swatch--other" /></span>
          <span class={`read__n ${otherOn ? '' : 'is-empty'}`}>{otherOn ? s!.phantomBpm : '—'}<small>bpm</small></span>
          <span class="read__meta">
            {phase === 'baseline' ? `Joins in ${clock(phaseLeft)}` : phase === 'after' ? 'Fading out' : s?.inStep ? 'In step' : s?.gap != null ? `${Math.abs(Math.round(s.gap))} bpm apart` : ' '}
          </span>
        </div>
      </section>
      <p class="sr-only" aria-live="polite">{spoken}</p>
      {p.placement === 'face' && p.mode === 'live' && <p class="hint hint--warn beta-line">Face mode is a beta, less accurate than a fingertip. The number shows only on a good signal.</p>}

      <div class="window window--session">
        <canvas ref={canvas} role="img" aria-label="Chart paper. Pen 1 writes your pulse in blue-black ink, pen 2 writes the other heart in green. The paper feeds faster while you breathe in." />
        {p.mode === 'live' && (
          <div ref={preview} class={`preview preview--${p.placement}`} aria-hidden="true">
            {p.placement === 'face' && <div class="preview__oval" />}
          </div>
        )}
      </div>

      <div class="breath">
        <canvas ref={dial} class="dial" aria-hidden="true" />
        {phase === 'paced' && s?.breath ? (
          <div class="say" aria-live="off">
            {s.breath.inhale ? 'Breathe in' : 'Breathe out'} · {s.breath.secondsLeft}
            <small>{s.breath.inhale ? 'The paper feeds fast' : 'The paper slows down'}</small>
          </div>
        ) : (
          <div class="say say--still">
            {phase === 'after' ? 'Breathe normally.' : 'Rest. Breathe as you normally do.'}
            <small>{phase === 'after' ? 'One last listen' : 'Listening to your resting pulse'}</small>
          </div>
        )}
      </div>
      {phase === 'paced' && <p class="dizzy">If you feel dizzy, stop and breathe normally.</p>}

      <p class="line" aria-live="polite">{line}</p>
      {phase === 'paced' && frame?.hints[0] && label !== 'good' && contact !== 0 && <p class="hint">{frame.hints[0]}</p>}
      {torch === false && <p class="hint hint--warn">Your phone's light can't be turned on here. Sit near a lamp so light shines through your fingertip.</p>}

      {p.mode === 'demo' && (
        <>
          <p class="hint">Demo: a synthetic fingertip signal runs through the same pipeline your camera would. Watch pen 1 lift when the hand twitches at 9 s.</p>
          <div class="keys keys--row">
            <button class="key key--small" onClick={toggleFf} aria-pressed={ff}>{ff ? 'Back to real time' : 'Fast-forward 8×'}</button>
          </div>
        </>
      )}
    </main>
  );
}

const sentence = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);

function phaseName(p: Phase): string {
  return p === 'baseline' ? 'Before' : p === 'paced' ? 'Breathe' : p === 'after' ? 'After' : 'Done';
}
function clock(s: number): string {
  const v = Math.max(0, Math.ceil(s));
  return v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v} s`;
}

/* ---------------------------------------------------------------- Result */

function Result(p: { session: StoredSession<HeartSummary>; onAgain(): void; onHome(): void; onHistory(): void; onAbout(): void }) {
  const { before, after, timeInStep, steps } = p.session.summary;
  const diff = before !== null && after !== null ? after - before : null;
  return (
    <main class="screen result">
      <Plate left={<button class="plate__btn" onClick={p.onHome}>Home</button>} name={p.session.mode === 'demo' ? 'Demo report' : 'Session report'}
        right={<button class="plate__btn" onClick={p.onHistory}>History</button>} />
      <div style={{ padding: '4px 10px 0' }}><TornStrip session={p.session} /></div>
      <h1 class="h2">{diff !== null && diff <= -3 ? 'It let you go.' : diff !== null ? 'It is still out there.' : 'Too faint to tell.'}</h1>
      <p class="lede">
        {diff === null
          ? 'There was not enough clean signal before and after to compare. Movement, pressing hard or dim light do that. Try again with a lighter touch.'
          : diff < 0
            ? `Your pulse read ${Math.abs(diff)} bpm lower after two minutes of slow breathing. You were in step with the other heart for ${timeInStep} seconds${steps ? `, and it slowed ${steps} ${steps === 1 ? 'time' : 'times'} for you` : ''}.`
            : `Your pulse did not drop this time (${diff > 0 ? '+' : ''}${diff} bpm). Coffee, talking, posture and a short session all count. Slow breathing still helps most people feel calmer.`}
      </p>
      <div class="panel">
        <p>A steady fingertip at rest is often within a few beats per minute of a medical sensor. Compare the trend over several strips, not one number.</p>
        <button class="link" onClick={p.onAbout}>Method and limits</button>
      </div>
      <div class="keys keys--row">
        <button class="key key--red" onClick={p.onAgain}>{p.session.mode === 'demo' ? 'Try my camera' : 'Again'}</button>
        <button class="key" onClick={p.onHome}>Done</button>
      </div>
    </main>
  );
}

/* ---------------------------------------------------------------- History */

function History(p: { store: LocalStore | null; onBack(): void; onDemo(): void; onOpen(s: StoredSession<HeartSummary>): void }) {
  const [items, setItems] = useState<StoredSession<HeartSummary>[] | null>(null);
  const load = () => { void p.store?.listSessions<HeartSummary>('second-heartbeat').then((list) => setItems([...list].sort((a, b) => b.startedAt - a.startedAt))); };
  useEffect(load, [p.store]);
  const clear = async () => {
    if (!confirm('Delete every saved strip on this phone?')) return;
    await p.store?.clear(); load();
  };
  return (
    <main class="screen history">
      <Plate left={<button class="plate__btn" onClick={p.onBack}>Back</button>} name="Past strips" sub={items?.length ? `${items.length} kept` : undefined} />
      {items === null && <p class="fine" style={{ marginTop: '16px' }}>Unrolling the paper.</p>}
      {items?.length === 0 && (
        <div class="empty">
          <StillPaper banner="NO STRIPS YET" pens={false} />
          <p class="fine">Strips you finish are kept on this phone only.</p>
          <div class="keys"><button class="key key--red" onClick={p.onDemo}>Run the demo heart</button></div>
        </div>
      )}
      {!!items?.length && (
        <ul class="stubs">
          {items.map((s) => {
            const d = s.summary.before !== null && s.summary.after !== null ? s.summary.after - s.summary.before : null;
            return (
              <li key={s.id}>
                <button class="stub" onClick={() => p.onOpen(s)}>
                  <span class="stub__date">
                    {new Date(s.startedAt).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    {s.mode === 'demo' && <span class="stamp-demo">Demo</span>}
                  </span>
                  <span class="stub__meta">{d === null ? 'Not enough clean signal' : d < 0 ? `${-d} bpm lower` : d > 0 ? `${d} bpm higher` : 'No change'} · in step {s.summary.timeInStep} s</span>
                  <span class="stub__nums"><span class="you">{s.summary.before ?? '—'}</span> → <span class="you">{s.summary.after ?? '—'}</span> <small>bpm</small></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {p.store && !p.store.persistent && <p class="fine" style={{ marginTop: '14px' }}>Sessions will not be kept in this window.</p>}
      {!!items?.length && <div class="keys"><button class="key" onClick={clear}>Delete all strips</button></div>}
    </main>
  );
}

/* ---------------------------------------------------------------- About: a page of the instrument manual */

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
        <h3>Reading the pulse</h3>
        <p>Each heartbeat pushes a little more blood into your fingertip, which then absorbs a little more light. The camera sees this as a tiny dip in brightness, mostly in the green channel. This is photoplethysmography (PPG), the same principle as a smartwatch sensor.</p>
        <p>Each frame is reduced to its average colour on your phone. The signal is resampled to 30 per second and band-pass filtered to 42–210 bpm, and each beat is found as a peak. Your rate is the median time between beats, checked against the strongest frequency in the last 10 seconds. If the two disagree, or your finger moves, pen 1 lifts and the number shows a dash instead of a guess.</p>
        <h3>The other heart</h3>
        <p>Pen 2 starts about 8 bpm below your resting pulse. The paper feeds fast for 4 seconds while you breathe in and slowly for 6 seconds while you breathe out, about six breaths a minute. Breathing at this pace makes heart rate rise and fall with each breath and, for most people, settle lower. When you stay within 3 bpm of it for 10 seconds, it slows by 2 more.</p>
        <h3>Limits</h3>
        <ul>
          <li>An estimate, not a medical measurement. It cannot detect arrhythmias such as atrial fibrillation, and it does not measure blood oxygen.</li>
          <li>Face mode is a beta. It is much less reliable than a fingertip.</li>
          <li>If you have chest pain, fainting, or a racing or irregular heartbeat that worries you, contact a doctor or emergency services, not an app.</li>
        </ul>
        <h3>Privacy</h3>
        <p>Video never leaves your device and is never stored. Strips are saved in this browser only. There is no account and no analytics.</p>
        <button class="key" onClick={onClose}>Close</button>
      </div>
    </dialog>
  );
}

render(<App />, document.getElementById('app')!);
