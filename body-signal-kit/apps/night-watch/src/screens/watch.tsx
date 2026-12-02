import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  startSession, SensorError,
  type AudioBlock, type LocalStore, type RunningSession,
} from '@bsk/engine';
import { nightWatch, sampleClockStart, type LoggedEvent, type TapeSummary } from '../app';
import type { DetectorState } from '../detector';
import { IrPanel } from '../footage/IrPanel';
import { dbToEnergy } from '../footage/ir';
import { clock, counter, duration, vhsDate } from '../tape';
import { BackLink, Bar, announce, useClock, type Go, type Tape } from '../ui';

const NOW_LABEL: Record<DetectorState['now'], string> = {
  settling: 'Learning the room', quiet: 'Quiet', breathing: 'Breathing', snoring: 'Snoring', sound: 'Movement or sound',
};
const FRAME = 240; // footage samples across the frame
const DEMO_SPEED = 60;

export function Watch({ mode, store, go }: { mode: 'live' | 'demo'; store: LocalStore | null; go: Go }) {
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
  // Footage ring: max energy per bucket (0.2 s of night live, 2 s of night in the sample).
  const ring = useRef(new Float32Array(FRAME));
  const bucket = useRef({ id: -1, max: 0 });
  const step = mode === 'demo' ? 2 : 0.2;
  const meter = useRef<number[]>([]);

  const finish = async () => {
    if (!run.current || saving) return;
    setSaving(true);
    const rec = await run.current.stop();
    if (!(rec.summary.duration >= 1)) {
      // No audio arrived (for example the stream never started): keep no empty tape.
      announce('Nothing was recorded, so no tape was saved.');
      go({ name: 'home' });
      return;
    }
    const tape: Tape = { id: rec.id, app: rec.app, mode: rec.mode, startedAt: rec.startedAt, endedAt: rec.endedAt, summary: rec.summary };
    await store?.putSession(tape).catch(() => undefined);
    announce(mode === 'demo' ? 'Sample night finished. The tape is ready.' : 'Listening stopped. The tape is saved.');
    go({ name: 'tape', tape });
  };
  const finishRef = useRef(finish); finishRef.current = finish;

  useEffect(() => {
    let cancelled = false; let lastUi = 0;
    startSession(nightWatch, mode, {
      store, speed: DEMO_SPEED,
      onProgress: (t, d) => setProgress([t, d]),
      onEnd: () => { void finishRef.current(); },
    }, {
      onOutput(o) {
        if (o.type === 'event') { setLog((l) => (l.includes(o.entry) ? [...l] : [...l, o.entry])); return; }
        const s = o.state;
        const e = dbToEnergy(s.db - s.floor);
        const id = Math.floor(s.t / step);
        const b = bucket.current;
        if (id !== b.id) {
          if (b.id >= 0) { const r = ring.current; r.copyWithin(0, 1); r[r.length - 1] = b.max; }
          b.id = id; b.max = e;
        } else b.max = Math.max(b.max, e);
        meter.current.push(Math.max(0, s.db - s.floor));
        if (meter.current.length > 48) meter.current.shift();
        const now = performance.now();
        if (now - lastUi > 200) { lastUi = now; setSt(s); }
      },
      onWakeLock: (a) => setWake(a),
    }).then((r) => {
      if (cancelled) { void r.stop(); return; }
      run.current = r;
      announce(mode === 'demo' ? 'Sample night playing.' : 'Listening started.');
      if (r.wakeLock && !r.wakeLock.supported) setWake(false);
    }).catch((e: SensorError) => { if (!cancelled) setError(e instanceof SensorError ? e : new SensorError('unknown', String(e))); });
    return () => { cancelled = true; void run.current?.stop(); };
  }, []);

  if (error) return <NoSignal error={error} go={go} />;

  const t = st?.t ?? 0;
  const origin = mode === 'demo' ? demoClock : startedAt;
  const clockMs = mode === 'demo' ? demoClock + t * 1000 : wall;
  const elapsed = mode === 'demo' ? t : (wall - startedAt) / 1000;
  const pauses = log.filter((e) => e.event.kind === 'pause').length;
  const snores = log.filter((e) => e.event.kind === 'snore').length;
  const recent = [...log].reverse().filter((e) => e.event.kind !== 'snore' || e.clipKey).slice(0, 5);
  const last = log[log.length - 1];
  const burnWindow = mode === 'demo' ? 90 : 20;
  const burn = last && t - last.event.end < burnWindow ? last.event : null;
  const silent = st && st.silentFor >= 4 ? Math.floor(st.silentFor) : 0;

  return (
    <main class="screen">
      <Bar
        left={mode === 'demo' ? <BackLink onClick={() => go({ name: 'home' })}>Leave</BackLink> : <span />}
        title={mode === 'demo' ? 'Sample night' : 'Recording'}
      />
      <div class="split">
        <div class="stack sticky">
          <IrPanel energy={() => ring.current} live paused={dim} leds={mode === 'live'}>
            <div class="osd" aria-hidden="true">
              <div class="osd__row">
                {mode === 'demo' ? <span>▶▶ ×{DEMO_SPEED}</span> : <span class="rec rec--on"><i />REC</span>}
                <span>MIC 01 &nbsp;IR</span>
              </div>
              <div class="osd__mid">{silent > 0 && <span>SILENCE {silent} S</span>}</div>
              <div class="osd__burn">
                {burn && <span class={burn.kind === 'pause' ? 'is-pause' : ''}>{burn.kind === 'pause' ? `POSSIBLE PAUSE ${Math.round(burn.end - burn.start)} S` : burn.kind === 'snore' ? 'SNORE' : 'SOUND'}</span>}
              </div>
              <div class="osd__row"><span>{vhsDate(clockMs).replace('. ', '.')} &nbsp;{clock(clockMs)}</span><span>SP {counter(elapsed)}</span></div>
            </div>
          </IrPanel>
          {mode === 'demo' && (
            <div class="stack" style={{ gap: '6px' }}>
              <div class="progress" role="progressbar" aria-label="Sample night progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 * Math.min(1, progress[0] / progress[1]))}>
                <span style={{ transform: `scaleX(${Math.min(1, progress[0] / progress[1])})` }} />
              </div>
              <p class="muted small">Sample night: {duration(progress[1])} of synthetic bedroom audio, played through the real detector at {DEMO_SPEED}× speed.</p>
            </div>
          )}
        </div>

        <div class="stack">
          <div class="live-now">
            <span class="live-now__state">{NOW_LABEL[st?.now ?? 'settling']}</span>
            <span class="live-now__sub">{mode === 'live' ? `${clock(clockMs, false)} · ${counter(elapsed)}` : counter(elapsed)}</span>
          </div>
          <div class="meter" aria-hidden="true">
            {Array.from({ length: 48 }, (_, i) => {
              const v = meter.current[meter.current.length - 48 + i] ?? 0;
              return <i key={i} class={v > 22 ? 'hot' : ''} style={{ transform: `scaleY(${Math.min(1, 0.05 + v / 38)})` }} />;
            })}
          </div>
          <dl class="stats">
            <div><dt>Snores</dt><dd>{snores}</dd></div>
            <div><dt>Possible pauses</dt><dd class={pauses ? 'is-pause' : ''}>{pauses}</dd></div>
            <div><dt>Listening</dt><dd>{counter(elapsed).slice(0, 5)}</dd></div>
            <div><dt>Screen</dt><dd style={{ fontSize: '17px' }}>{mode === 'demo' ? 'not needed' : wake === null ? 'checking' : wake ? 'stays on' : 'may lock'}</dd></div>
          </dl>
          {wake === false && mode === 'live' && <p class="warn">This browser cannot keep the screen on. Set auto-lock to "never" for tonight, or the recording will stop when the screen locks.</p>}

          <section aria-labelledby="latest-h" class="stack" style={{ gap: '4px' }}>
            <h2 id="latest-h" class="h2">On the tape so far</h2>
            {recent.length === 0
              ? <p class="muted small">Nothing yet. Events land here as they happen.</p>
              : (
                <ol class="ticker">
                  {recent.map((e) => (
                    <li key={e.id} class={e.event.kind === 'pause' ? 'is-pause' : ''}>
                      <time>{clock(origin + e.event.start * 1000)}</time>
                      <span>{e.event.kind === 'pause' ? `Possible pause, ${Math.round(e.event.end - e.event.start)} s` : e.event.kind === 'snore' ? 'Snoring, clip kept' : 'Sound'}</span>
                    </li>
                  ))}
                </ol>
              )}
          </section>

          <div class="actions">
            {mode === 'live' && <button class="btn" onClick={() => setDim(true)}>Dim the screen</button>}
            {!confirmStop
              ? <button class="btn" onClick={() => setConfirmStop(true)}>{mode === 'demo' ? 'Stop and see the tape' : 'Stop listening'}</button>
              : (
                <div class="confirm" role="group" aria-labelledby="confirm-q">
                  <p id="confirm-q">End {mode === 'demo' ? 'the sample' : 'tonight\'s recording'} and save the tape?</p>
                  <div class="confirm__row">
                    <button class="btn btn--primary" disabled={saving} onClick={() => void finish()}>{saving ? 'Saving…' : 'End and save'}</button>
                    <button class="btn" onClick={() => setConfirmStop(false)}>Keep listening</button>
                  </div>
                </div>
              )}
          </div>
        </div>
      </div>
      {dim && (
        <button class="dimmer" onClick={() => setDim(false)} aria-label="Screen dimmed, still recording. Tap to wake the screen.">
          <span><span class="rec"><i />REC</span> &nbsp;{clock(clockMs, false)}<br />tap to wake</span>
        </button>
      )}
    </main>
  );
}

function NoSignal({ error, go }: { error: SensorError; go: Go }) {
  const flat = () => new Float32Array(1);
  return (
    <main class="screen screen--narrow">
      <Bar left={<BackLink onClick={() => go({ name: 'home' })} />} title="No signal" />
      <IrPanel energy={flat} live noise={0.36}>
        <div class="osd" aria-hidden="true">
          <div class="osd__row"><span class="rec rec--stby"><i />STOP</span><span>MIC 01</span></div>
          <div class="osd__mid"><span class="nosignal">NO SIGNAL</span></div>
          <div class="osd__burn" />
          <div class="osd__row"><span>--:--:--</span><span>SP 00:00:00</span></div>
        </div>
      </IrPanel>
      <h1 class="h1">The microphone did not start</h1>
      <p class="lede">{error.message}</p>
      {error.code === 'denied' && (
        <ol class="steps">
          <li><div><b>Open the site settings</b><p>Tap the icon next to the address bar.</p></div></li>
          <li><div><b>Allow the microphone</b><p>Set Microphone to Allow for this site.</p></div></li>
          <li><div><b>Come back and start again</b><p>Nothing was recorded.</p></div></li>
        </ol>
      )}
      {error.code === 'insecure' && <p class="muted">Microphones only work on secure (https) pages.</p>}
      <div class="actions">
        <button class="btn btn--primary" onClick={() => go({ name: 'setup' })}>Try again</button>
        <button class="btn" onClick={() => go({ name: 'watch', mode: 'demo' })}>Play the sample night instead</button>
      </div>
    </main>
  );
}
