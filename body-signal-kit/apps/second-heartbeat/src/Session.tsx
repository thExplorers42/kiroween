import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import {
  fingerCoverage, holdWakeLock, newId, startSession, SensorError,
  type CameraFrame, type LocalStore, type RunningSession, type StoredSession, type WakeLockHandle,
} from '@bsk/engine';
import { secondHeartbeat, type HeartFrame, type HeartSummary, type SeriesPoint } from './app';
import { breathAt, Coach, SCRIPT, SYNC, type CoachState } from './coach';
import { PulseGuide, type GuideState } from './guide';
import { Beat, breathsDone, lung, phantomShape } from './feeds';
import { Hero, Legend } from './Hero';
import { SessionChart } from './Result';
import { Thump } from './sound';
import { clock, Ghost, IconClose, IconSoundOff, IconSoundOn, IconWind, Says } from './ui';

export type CamError = 'denied' | 'nocamera' | 'busy' | 'insecure' | 'unknown' | 'stopped';
const BREATHS = SCRIPT.paced / 10;
/** No touch screen and a fine pointer: a laptop or desktop with a webcam. */
const DESKTOP = typeof matchMedia !== 'undefined' && matchMedia('(pointer: fine)').matches && !matchMedia('(any-pointer: coarse)').matches;

interface ViewModel {
  top: string;
  breaths: number;
  breathing: boolean;
  say: { kind: 'breath'; inhale: boolean; count: number; progress: number } | { kind: 'guide'; title: string; detail: string; count: number | null; paused: boolean; good: boolean; waited: number };
  bubble: string;
  legendYou: string; legendOther: string | null;
  you: { label: string; value: number | null; unit: string; chip: string; tone: 'good' | 'fair' | 'wait' };
  other: { value: number | null; chip: string };
  notice: { title: string; detail: string } | null;
  escape: 'quiet' | 'stuck' | null;
  torchNote: boolean;
  cover: number | null;
  series: SeriesPoint[] | null;
  inStep: boolean;
}

/* ------------------------------------------------------------------ shared view */

function SessionView(p: {
  vm: ViewModel; starting?: boolean; held: boolean; sound: boolean; lens?: { ref: RefObject<HTMLDivElement> };
  sample: Parameters<typeof Hero>[0]['sample'];
  onEnd(): void; onSound(): void; onResume(): void; onBreathe?(): void; onKeepTrying?(): void;
}) {
  const { vm } = p;
  const say = vm.say;
  return (
    <main class="screen session" data-screen="session">
      <header class="bar">
        <button class="icon-btn" onClick={p.onEnd} aria-label="End session"><IconClose /></button>
        <div class="bar__mid">
          <span class="bar__time">{vm.top}</span>
          <span class="dots" role="img" aria-label={`${vm.breaths} of ${BREATHS} slow breaths`}>
            {Array.from({ length: BREATHS }, (_, i) => <i key={i} class={i < vm.breaths ? 'done' : vm.breathing && i === vm.breaths ? 'now' : ''} />)}
          </span>
        </div>
        <button class="icon-btn" onClick={p.onSound} aria-pressed={p.sound} aria-label={p.sound ? 'Sound on' : 'Sound off'}>{p.sound ? <IconSoundOn /> : <IconSoundOff />}</button>
      </header>

      <div class="session__grid">
        <div class="session__main">
          <Hero sample={p.sample} class="hero--session" label="The chart recorder: the black pen writes your pulse, the green pen writes the other heart.">
            <Says class="says--hero" size={48}>{vm.bubble}</Says>
            <Legend you={vm.legendYou} other={vm.legendOther} />
          </Hero>
          {vm.series && (
            <section class="card chart-card chart-card--wide" aria-label="This session, beat by beat">
              <SessionChart series={vm.series} live happy={vm.inStep} />
            </section>
          )}
        </div>

        <div class="session__side">
          {say.kind === 'breath' ? (
            <div class="say say--breath" aria-live="polite">
              <div class="say__line">
                <span class="say__word">{say.inhale ? 'Breathe in' : 'Breathe out'}</span>
                <span class="say__count" aria-hidden="true">{say.count}</span>
              </div>
              <span class="pace" aria-hidden="true"><i style={{ width: `${Math.round((say.inhale ? say.progress : 1 - say.progress) * 100)}%` }} /></span>
            </div>
          ) : null}
          {say.kind === 'breath' ? (
            <p class="say__hint">In for 4, out for 6. Let the green heart lead you down.</p>
          ) : (
            <div class={`say say--guide ${say.good ? 'is-good' : ''}`} aria-live="polite">
              <FingerOnCamera />
              <div>
                <span class="say__title">{p.starting ? 'Opening the camera' : say.title}</span>
                <span class="say__detail">{p.starting ? 'Allow the camera when your browser asks.' : say.detail}</span>
                {!p.starting && (
                  <span class="say__live">
                    <i class={say.paused ? '' : 'is-on'} aria-hidden="true" />
                    {say.paused ? `Camera on · looking for your pulse · ${say.waited} s` : `Reading · ${say.count ?? 0} s to go`}
                  </span>
                )}
              </div>
            </div>
          )}

          <div class="reads">
            <div class="card read">
              <div class="read__head">
                <span class="read__label">{vm.you.label}</span>
                {p.lens && (
                  <span class="lens" style={{ '--cover': String(vm.cover ?? 0) }} title="What the camera sees">
                    <span class="lens__video" ref={p.lens.ref} />
                    <svg viewBox="0 0 40 40" aria-hidden="true"><circle class="lens__track" cx="20" cy="20" r="18" /><circle class="lens__ring" cx="20" cy="20" r="18" pathLength="1" /></svg>
                  </span>
                )}
              </div>
              <span class={`num num--you ${vm.you.value === null ? 'is-empty' : ''} ${vm.you.tone === 'fair' ? 'is-fair' : ''}`}>
                {vm.you.value ?? '—'}<small>{vm.you.unit}</small>
              </span>
              <span class={`chip chip--${vm.you.tone}`}><i />{vm.you.chip}</span>
            </div>
            <div class="card read">
              <div class="read__head"><span class="read__label">The other heart</span></div>
              <span class={`num num--other ${vm.other.value === null ? 'is-empty' : ''}`}>{vm.other.value ?? '—'}<small>bpm</small></span>
              <span class="chip">{vm.other.chip}</span>
            </div>
          </div>

          {vm.notice && (
            <div class="notice" role="status"><b>{vm.notice.title}</b> {vm.notice.detail}</div>
          )}
          {vm.torchNote && (
            <p class="note">No flashlight on this camera. A bright lamp behind your fingertip helps.</p>
          )}
          {vm.escape === 'stuck' && (
            <div class="card stuck" role="alert" ref={(el) => { if (el && !el.dataset.seen) { el.dataset.seen = '1'; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }}>
              <b>Still no clear pulse.</b>
              <p>Warm your hands, rest your arm on a table and press lightly. Or breathe along without the camera.</p>
              <div class="row">
                <button class="btn btn-primary btn--sm" onClick={p.onBreathe}><IconWind />Breathe along instead</button>
                <button class="btn btn-soft btn--sm" onClick={p.onKeepTrying}>Keep trying</button>
              </div>
            </div>
          )}
          {vm.escape === 'quiet' && (
            <button class="btn-quiet" onClick={p.onBreathe}>No luck? Breathe along without the camera</button>
          )}
        </div>
      </div>

      {p.held && (
        <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="paused-title">
          <div class="card overlay__card">
            <Ghost size={72} />
            <h2 id="paused-title">Paused</h2>
            <p>You left the page, so the clock stopped. Pick up where you were?</p>
            <div class="row">
              <button class="btn btn-primary" onClick={p.onResume} autoFocus>Carry on</button>
              <button class="btn btn-soft" onClick={p.onEnd}>End</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

/** A small drawing: a fingertip resting on the back camera and the flash. */
function FingerOnCamera() {
  return (
    <svg class="finger" viewBox="0 0 64 72" aria-hidden="true">
      <rect x="8" y="2" width="48" height="68" rx="10" class="finger__phone" />
      <rect x="13" y="7" width="24" height="24" rx="6" class="finger__bump" />
      <circle cx="20" cy="15" r="4.5" class="finger__lens" />
      <circle cx="31" cy="14" r="2.2" class="finger__flash" />
      <path d="M14 46 C10 30 12 8 24 7 C36 6 38 30 34 46 Z" class="finger__tip" />
    </svg>
  );
}

function useSound() {
  const [sound, setSound] = useState(false);
  const thump = useRef<Thump | null>(null);
  useEffect(() => () => thump.current?.close(), []);
  const toggle = () => {
    if (!thump.current) thump.current = new Thump();
    const next = !sound; setSound(next); thump.current.setEnabled(next);
  };
  return { sound, toggle, thump };
}

/** Pause while the tab is hidden; the user picks up with "Carry on". */
function useHeld(active: () => boolean) {
  const [held, setHeld] = useState(false);
  const ref = useRef(false);
  useEffect(() => {
    const onVis = () => { if (document.hidden && active()) { ref.current = true; setHeld(true); } };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const resume = () => { ref.current = false; setHeld(false); };
  return { held, heldRef: ref, resume };
}

async function save(store: LocalStore | null, s: StoredSession<HeartSummary>) {
  await store?.putSession(s).catch(() => undefined);
}

/* ------------------------------------------------------------------ camera session */

function bubbleFor(s: CoachState, sinceStep: number, inPaced: number): string {
  if (s.phase === 'baseline') return 'Let me hear your heart first.';
  if (s.phase === 'after' || s.phase === 'done') return 'Breathe normally now.';
  if (inPaced < 6) return 'Hi. Breathe with me?';
  if (sinceStep < 6) return 'A little slower now.';
  if (s.inStep) return 'In step. Stay with me.';
  if (s.gap === null) return 'Keep breathing with me.';
  if (s.gap > SYNC.within) return 'Slower, like me.';
  return 'Lovely. Keep going.';
}

function cameraVm(s: CoachState, g: GuideState, f: HeartFrame | null, x: { waited: number; pm: number; torch: boolean | null; series: SeriesPoint[]; keepTrying: boolean; sinceStep: number; cover: number }): ViewModel {
  const label = f?.label ?? 'searching';
  const tPaced = s.t - SCRIPT.baseline;
  const breathing = s.phase === 'paced';
  const value = g.showNumber && f?.bpm != null ? f.bpm : null;
  const youTone: ViewModel['you']['tone'] = value === null ? 'wait' : label === 'good' ? 'good' : 'fair';
  const youChip = value === null
    ? (label === 'searching' && g.instruction.step === 'finding' ? 'Finding your pulse' : breathing ? 'No reading' : 'Not reading yet')
    : `${label === 'good' ? 'Good' : 'Fair'} signal ±${x.pm}`;
  // Laptops and desktops: a webcam faces you and has no flash.
  const instruction = DESKTOP && g.instruction.step === 'cover'
    ? { ...g.instruction, detail: 'Rest a fingertip over the webcam, with a lamp behind your hand.' }
    : g.instruction;
  const phantomOn = s.phantomBpm !== null && s.phase !== 'baseline';
  const otherChip = s.phase === 'baseline' ? (g.clockRunning ? `Joins in ${s.phaseLeft} s` : 'Waiting for you')
    : s.phase === 'after' || s.phase === 'done' ? 'Resting now'
    : s.inStep ? 'In step with you' : s.gap !== null ? `${Math.abs(Math.round(s.gap))} bpm apart` : 'Breathing with you';
  const top = s.phase === 'baseline' ? 'Reading your pulse' : breathing ? `${clock(SCRIPT.paced - tPaced)} left` : 'Last reading';
  return {
    top,
    breaths: Math.min(BREATHS, breathsDone(Math.max(0, tPaced))),
    breathing,
    say: breathing && s.breath
      ? { kind: 'breath', inhale: s.breath.inhale, count: s.breath.secondsLeft, progress: s.breath.progress }
      : { kind: 'guide', title: instruction.title, detail: instruction.detail, count: s.phaseLeft, paused: !g.clockRunning, good: g.instruction.step === 'good', waited: Math.round(x.waited) },
    bubble: bubbleFor(s, x.sinceStep, tPaced),
    legendYou: 'You', legendOther: phantomOn ? 'The other heart' : null,
    you: { label: 'You', value, unit: 'bpm', chip: youChip, tone: youTone },
    other: { value: phantomOn ? s.phantomBpm : null, chip: otherChip },
    notice: breathing && value === null && f ? { title: instruction.title + '.', detail: 'Keep breathing. Your number comes back when your pulse is clear.' } : null,
    escape: s.phase === 'baseline' ? (g.stuck && !x.keepTrying ? 'stuck' : 'quiet') : null,
    torchNote: x.torch === false && !DESKTOP && s.phase === 'baseline',
    cover: x.cover,
    series: s.phase === 'baseline' ? null : x.series,
    inStep: s.inStep,
  };
}

const startVm = (): ViewModel => ({
  top: 'Reading your pulse', breaths: 0, breathing: false,
  say: { kind: 'guide', title: 'Cover the camera', detail: DESKTOP ? 'Rest a fingertip over the webcam, with a lamp behind your hand.' : 'Rest your fingertip over the back camera and the flash. Press lightly.', count: SCRIPT.baseline, paused: true, good: false, waited: 0 },
  bubble: 'Let me hear your heart first.', legendYou: 'You', legendOther: null,
  you: { label: 'You', value: null, unit: 'bpm', chip: 'Finding your pulse', tone: 'wait' },
  other: { value: null, chip: 'Waiting for you' },
  notice: null, escape: 'quiet', torchNote: false, cover: 0, series: null, inStep: false,
});

export function CameraSession(p: {
  store: LocalStore | null; startAt: number | null; demo: boolean; speed: number;
  onDone(s: StoredSession<HeartSummary>): void; onExit(): void; onBreathe(): void; onError(e: CamError): void;
}) {
  const [vm, setVm] = useState<ViewModel>(startVm);
  const [starting, setStarting] = useState(true);
  const lens = useRef<HTMLDivElement>(null);
  const live = useRef<{ you: number | null; other: number | null }>({ you: null, other: null });
  const ctl = useRef<{ end(): void; keepTrying(): void }>({ end: p.onExit, keepTrying: () => undefined });
  const finished = useRef(false);
  const { sound, toggle, thump } = useSound();
  const { held, heldRef, resume } = useHeld(() => !finished.current);

  useEffect(() => {
    let cancelled = false;
    const coach = new Coach({ startAt: p.startAt });
    const guide = new PulseGuide();
    const series: SeriesPoint[] = [];
    const recent: number[] = [];
    let run: RunningSession<CameraFrame, HeartSummary> | null = null;
    let torch: boolean | null = null, keepTrying = false;
    let sessionT = 0, lastFT: number | null = null, lastUi = 0, lastWall = performance.now(), lastSlot = -1;
    let beats = 0, steps = 0, stepAt = -100, phantomStart: number | null = null;
    const started = Date.now();
    let openedAt = performance.now();

    const pmOf = () => {
      if (recent.length < 10) return 4;
      const m = recent.reduce((a, b) => a + b, 0) / recent.length;
      const sd = Math.sqrt(recent.reduce((a, b) => a + (b - m) ** 2, 0) / recent.length);
      return Math.max(2, Math.min(8, Math.round(1 + 1.5 * sd)));
    };

    const finish = async (ended: boolean) => {
      if (finished.current) return; finished.current = true;
      const s = coach.state;
      if (s.phase === 'baseline') { await run?.stop(); p.onExit(); return; }
      const rec = await run?.stop();
      const tPaced = Math.min(SCRIPT.paced, Math.max(0, sessionT - SCRIPT.baseline));
      const summary: HeartSummary = {
        kind: 'camera', placement: 'finger',
        before: s.before?.bpm ?? null, beforeQuality: s.before?.quality ?? 'none',
        after: ended ? null : s.after?.bpm ?? null, afterQuality: ended ? 'none' : s.after?.quality ?? 'none',
        timeInStep: s.timeInStep, steps: s.steps, phantomStart, phantomEnd: s.phantomBpm,
        breaths: Math.min(BREATHS, breathsDone(tPaced)), breathingS: Math.round(tPaced), ended, series,
      };
      const stored: StoredSession<HeartSummary> = {
        id: rec?.id ?? newId('second-heartbeat-'), app: 'second-heartbeat', mode: p.demo ? 'demo' : 'live',
        startedAt: rec?.startedAt ?? started, endedAt: Date.now(), summary,
      };
      await save(p.store, stored);
      p.onDone(stored);
    };
    ctl.current = { end: () => void finish(true), keepTrying: () => { keepTrying = true; } };

    const onOutput = (f: HeartFrame) => {
      if (cancelled || finished.current) return;
      lastWall = performance.now();
      const dt = lastFT === null ? 0 : Math.max(0, Math.min(0.25, f.t - lastFT));
      lastFT = f.t;
      if (heldRef.current) return;
      const g = guide.update({ t: f.t, label: f.label, hints: f.hints, cam: f.cam, torch, phase: coach.state.phase });
      if (g.clockRunning) sessionT += dt;
      if (!g.stuck) keepTrying = false;
      // The coach runs on session time; map the beat time onto the same clock.
      const offset = f.t - sessionT;
      const s = coach.update(sessionT, { ...f, beatAt: f.beatAt !== null ? f.beatAt - offset : null });
      if (s.phantomBpm !== null && phantomStart === null) phantomStart = s.phantomBpm;
      if (s.steps !== steps) { steps = s.steps; stepAt = sessionT; }
      if (g.showNumber && f.bpm !== null) { recent.push(f.bpm); if (recent.length > 150) recent.shift(); }

      // What the pens write: your pulse only while it is clear; the other heart once it arrives.
      live.current.you = g.showNumber ? Math.max(-1.4, Math.min(1.4, f.shape)) * 0.55 + 0.1 : null;
      const lastBeat = s.phantomBeats[s.phantomBeats.length - 1];
      live.current.other = s.phantomBpm !== null && (s.phase === 'paced' || s.phase === 'after') && lastBeat !== undefined
        ? phantomShape(sessionT - lastBeat) * 0.85 - 0.1 : null;
      if (s.phantomBeats.length !== beats) { beats = s.phantomBeats.length; if (s.phase === 'paced') thump.current?.beat(s.inStep); }

      // One chart point every 0.5 s of session time.
      const slot = Math.floor(sessionT * 2);
      if (slot !== lastSlot && s.phase !== 'done') {
        lastSlot = slot;
        series.push({
          t: Math.round(sessionT * 10) / 10,
          you: g.showNumber ? f.bpm : null,
          pm: pmOf(),
          other: s.phase === 'paced' ? s.phantomBpm : null,
          gap: g.showNumber ? null : f.hints.includes('Hold still') ? 'moved' : 'unclear',
        });
      }
      if (s.phase === 'done') { void finish(false); return; }
      const now = performance.now();
      if (now - lastUi > 200) {
        lastUi = now;
        setVm(cameraVm(s, g, f, { waited: (performance.now() - openedAt) / 1000, pm: pmOf(), torch, series: series.slice(), keepTrying, sinceStep: sessionT - stepAt, cover: fingerCoverage(f.cam) }));
      }
    };

    startSession(secondHeartbeat, p.demo ? 'demo' : 'live', 'finger', { onOutput }).then((r) => {
      if (cancelled) { void r.stop(); return; }
      run = r;
      openedAt = performance.now();
      setStarting(false);
      const src = r.source as { video?: HTMLVideoElement; torchSupported?: boolean; setSpeed?: (n: number) => void };
      if (src.video && lens.current) lens.current.appendChild(src.video);
      torch = p.demo ? true : !!src.torchSupported;
      if (p.demo && p.speed > 1) src.setSpeed?.(p.speed);
    }).catch(async (e: unknown) => {
      if (cancelled) return;
      p.onError(await classifyError(e));
    });

    // If frames stop arriving while we are visible (the camera was taken away), say so.
    const watchdog = setInterval(() => {
      if (!run || finished.current || heldRef.current || document.hidden) { lastWall = performance.now(); return; }
      if (performance.now() - lastWall > 5000) { finished.current = true; void run.stop(); p.onError('stopped'); }
    }, 1000);

    // Leaving by the back button ends the session like the X does (saved once breathing began).
    // run.stop() is idempotent, so the camera and torch are always released.
    return () => {
      cancelled = true; clearInterval(watchdog);
      if (!finished.current && coach.state.phase !== 'baseline') void finish(true);
      finished.current = true; void run?.stop();
    };
  }, []);

  return (
    <SessionView vm={vm} starting={starting} held={held} sound={sound} lens={{ ref: lens }}
      sample={() => live.current}
      onEnd={() => { resume(); ctl.current.end(); }} onSound={toggle} onResume={resume}
      onBreathe={p.onBreathe} onKeepTrying={() => { ctl.current.keepTrying(); setVm((v) => ({ ...v, escape: 'quiet' })); }} />
  );
}

async function classifyError(e: unknown): Promise<CamError> {
  if (!(e instanceof SensorError)) return 'unknown';
  if (e.code === 'denied') return 'denied';
  if (e.code === 'insecure') return 'insecure';
  if (e.code === 'unavailable') {
    try {
      const devices = await navigator.mediaDevices?.enumerateDevices?.();
      if (devices && !devices.some((d) => d.kind === 'videoinput')) return 'nocamera';
    } catch { /* fall through */ }
    return navigator.mediaDevices ? 'busy' : 'nocamera';
  }
  return 'unknown';
}

/* ------------------------------------------------------------------ breathe along (no camera) */

export function BreatheSession(p: { store: LocalStore | null; startAt: number | null; speed: number; onDone(s: StoredSession<HeartSummary>): void; onExit(): void }) {
  const start = Math.round(Math.max(54, Math.min(72, p.startAt ?? 64)));
  const [vm, setVm] = useState<ViewModel>(() => breatheVm(0, start, -100));
  const live = useRef<{ you: number | null; other: number | null }>({ you: null, other: null });
  const ctl = useRef<{ end(): void }>({ end: p.onExit });
  const finished = useRef(false);
  const { sound, toggle, thump } = useSound();
  const { held, heldRef, resume } = useHeld(() => !finished.current);

  useEffect(() => {
    let t = 0, last: number | null = null, raf = 0, lastUi = 0, tempo = start, stepAt = -100, lastFrac = 0;
    const heart = new Beat(start);
    const began = Date.now();
    let lock: WakeLockHandle | null = null;
    void holdWakeLock().then((l) => { if (finished.current) void l.release(); else lock = l; });

    const finish = async (ended: boolean) => {
      if (finished.current) return; finished.current = true;
      cancelAnimationFrame(raf); void lock?.release();
      const breaths = Math.min(BREATHS, breathsDone(t));
      if (ended && breaths < 1) { p.onExit(); return; }
      const summary: HeartSummary = {
        kind: 'breathe', placement: 'finger', before: null, after: null, timeInStep: 0,
        steps: Math.round((start - tempo) / SYNC.step), phantomStart: start, phantomEnd: tempo,
        breaths, breathingS: Math.round(Math.min(SCRIPT.paced, t)), ended,
      };
      const stored: StoredSession<HeartSummary> = { id: newId('second-heartbeat-'), app: 'second-heartbeat', mode: 'live', startedAt: began, endedAt: Date.now(), summary };
      await save(p.store, stored);
      p.onDone(stored);
    };
    ctl.current = { end: () => void finish(true) };

    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      const now = ms / 1000;
      const dt = last === null ? 0 : Math.max(0, Math.min(0.25, now - last));
      last = now;
      if (heldRef.current || document.hidden) return;
      t += dt * p.speed;
      // the other heart steps down 2 bpm every 40 s, like it does when you are in step
      const want = Math.max(SYNC.floor, start - SYNC.step * Math.floor(t / 40));
      if (want !== tempo) { tempo = want; heart.bpm = tempo; stepAt = t; }
      const v = heart.at(t);
      if (heart.fraction < lastFrac) thump.current?.beat(false);
      lastFrac = heart.fraction;
      live.current = { you: lung(t) * 1.15 - 0.35, other: v * 0.85 - 0.1 };
      if (t >= SCRIPT.paced) { void finish(false); return; }
      if (ms - lastUi > 200) { lastUi = ms; setVm(breatheVm(t, tempo, t - stepAt)); }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      if (!finished.current) void finish(true); // the back button ends it like the X does
      void lock?.release(); finished.current = true;
    };
  }, []);

  return (
    <SessionView vm={vm} held={held} sound={sound} sample={() => live.current}
      onEnd={() => { resume(); ctl.current.end(); }} onSound={toggle} onResume={resume} />
  );
}

function breatheVm(t: number, tempo: number, sinceStep: number): ViewModel {
  const b = breathAt(t);
  const done = Math.min(BREATHS, breathsDone(t));
  return {
    top: `${clock(SCRIPT.paced - t)} left`, breaths: done, breathing: true,
    say: { kind: 'breath', inhale: b.inhale, count: b.secondsLeft, progress: b.progress },
    bubble: t < 6 ? 'Hi. Breathe with me?' : sinceStep < 6 ? 'A little slower now.' : b.inhale ? 'Slowly in…' : 'Slower, like me.',
    legendYou: 'Breath pace', legendOther: 'The other heart',
    you: { label: 'Breaths paced', value: done, unit: `of ${BREATHS}`, chip: b.inhale ? 'In for 4' : 'Out for 6', tone: 'good' },
    other: { value: tempo, chip: 'Its tempo now' },
    notice: null, escape: null, torchNote: false, cover: null, series: null, inStep: false,
  };
}
