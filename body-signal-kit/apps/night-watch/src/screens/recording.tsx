import { useEffect, useRef, useState } from 'preact/hooks';
import type { DetectorState } from '../detector';
import { nightsChanged, peekRecovered, useStore } from '../night/nights';
import { activeRecording, type RecSnapshot } from '../night/session';
import { counter, duration } from '../tape';
import { clockAt } from '../draw/nightDraw';
import { announce, Icon, Link, navigate, plural, reducedMotion, TopBar, useClock } from '../ui';

const NOW: Record<DetectorState['now'], string> = {
  settling: 'Learning the room', quiet: 'Quiet', breathing: 'Breathing', snoring: 'Snoring', sound: 'Movement or a sound',
};
const AUTO_DIM_MS = 90_000;

function useRecording(): RecSnapshot | null {
  const rec = activeRecording();
  const [snap, setSnap] = useState<RecSnapshot | null>(rec?.snap ?? null);
  useEffect(() => {
    if (!rec) return;
    setSnap(rec.snap);
    return rec.subscribe(() => setSnap(rec.snap));
  }, [rec]);
  return rec ? snap : null;
}

export function RecordingScreen() {
  const snap = useRecording();
  const wall = useClock(1000);
  const [confirm, setConfirm] = useState(false);
  const [dim, setDim] = useState(false);
  const [saving, setSaving] = useState(false);
  const idle = useRef(Date.now());

  // Dim by itself after a while without a touch, to save the battery and keep the room dark.
  useEffect(() => {
    if (!snap || snap.debug) return;
    const poke = () => { idle.current = Date.now(); };
    const id = setInterval(() => { if (!confirm && Date.now() - idle.current > AUTO_DIM_MS) setDim(true); }, 5000);
    addEventListener('pointerdown', poke); addEventListener('keydown', poke);
    return () => { clearInterval(id); removeEventListener('pointerdown', poke); removeEventListener('keydown', poke); };
  }, [!!snap, confirm]);

  if (!snap) return <NotRecording />;

  const stop = async () => {
    const rec = activeRecording();
    if (!rec || saving) return;
    setSaving(true);
    const tape = await rec.stop();
    nightsChanged();
    if (!tape) { announce('Nothing was recorded, so no night was saved.'); navigate({ name: 'home' }, { replace: true }); return; }
    announce('Recording stopped. Your night is ready.');
    navigate({ name: 'night', id: tape.id }, { replace: true });
  };

  const learning = snap.now === 'settling';
  const wakeOk = snap.wake === 'on' || snap.wake === 'checking';
  return (
    <main class="screen rec">
      <TopBar back={{ name: 'home' }} backLabel="Home" right={<span class="rec__tag"><span class="recdot" aria-hidden="true" />Recording</span>} />

      <section class="rec__main" aria-labelledby="rec-h">
        <p class="rec__clock mono" aria-hidden="true">{clockAt(wall, 0, { seconds: false })}</p>
        <h1 id="rec-h" class="sr-only">Recording, {counter(snap.nightT)} so far</h1>
        <p class="rec__elapsed"><span class="mono">{counter(snap.nightT)}</span> recorded</p>
        <Level levels={snap.levels} />
        <p class={`rec__now rec__now--${snap.now}`} aria-live="polite">{NOW[snap.now]}{learning ? '…' : ''}</p>
        {learning && <p class="rec__hint">Put the phone face down now. You can leave this page open and go to sleep.</p>}
      </section>

      {snap.notice && (
        <div class="banner" role="status">
          <Icon name="alert" />
          <p><b>{duration(snap.notice.dur)} was not recorded</b> while the screen was off. Leave this page open with the screen on.</p>
          <button type="button" class="btn btn--small" onClick={() => activeRecording()?.dismissNotice()}>OK</button>
        </div>
      )}
      {snap.micTrouble && <div class="banner banner--warn" role="alert"><Icon name="mic" /><p><b>The microphone stopped.</b> Trying to reconnect. If this stays, stop and start again.</p></div>}
      {!wakeOk && (
        <div class="banner banner--warn" role="status">
          <Icon name="bolt" />
          <p><b>This browser can't keep the screen on.</b> Set Auto-Lock to Never for tonight (Settings, Display), or the recording stops when the screen locks.</p>
        </div>
      )}

      <dl class="rec__stats">
        <div><dt>Snores</dt><dd class="mono">{snap.snores}</dd></div>
        <div><dt>Possible pauses</dt><dd class={`mono ${snap.pauses ? 'amber' : ''}`}>{snap.pauses}</dd></div>
        <div><dt>Screen</dt><dd>{snap.wake === 'on' ? 'Stays on' : snap.wake === 'checking' ? 'Checking' : 'May lock'}</dd></div>
      </dl>

      {snap.recent.length > 0 && (
        <section aria-labelledby="so-far" class="rec__recent">
          <h2 id="so-far" class="eyebrow">So far</h2>
          <ul>
            {snap.recent.map((e) => (
              <li key={e.id} class={e.event.kind === 'pause' ? 'is-pause' : ''}>
                <span class="mono">{clockAt(snap.startedAt, e.event.start)}</span>
                <span>{e.event.kind === 'pause' ? `Possible breathing pause, ${Math.round(e.event.end - e.event.start)} s` : e.event.kind === 'snore' ? 'Snoring, clip kept' : 'A sound, clip kept'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div class="rec__actions">
        {!confirm ? <>
          <button type="button" class="btn btn--big" onClick={() => setDim(true)}><Icon name="moon" />Dim the screen</button>
          <button type="button" class="btn btn--primary btn--big" onClick={() => setConfirm(true)}><Icon name="sun" />Stop and see my night</button>
        </> : (
          <div class="confirm" role="group" aria-labelledby="stop-q">
            <p id="stop-q"><b>Stop recording?</b> {snap.nightT < 600 ? `Only ${duration(snap.nightT)} on the recording so far.` : `${plural(snap.pauses, 'possible pause', 'possible pauses')} so far.`}</p>
            <div class="confirm__row">
              <button type="button" class="btn btn--primary" disabled={saving} onClick={() => void stop()}>{saving ? 'Saving…' : 'Stop and save'}</button>
              <button type="button" class="btn" onClick={() => setConfirm(false)}>Keep recording</button>
            </div>
          </div>
        )}
      </div>

      {dim && (
        <button type="button" class="dimmer" onClick={() => { idle.current = Date.now(); setDim(false); }} aria-label="Screen dimmed, still recording. Tap to wake the screen.">
          <span class="dimmer__c mono">{clockAt(wall, 0, { seconds: false })}</span>
          <span class="dimmer__s"><span class="recdot" aria-hidden="true" />Recording · tap to wake</span>
        </button>
      )}
    </main>
  );
}

/** Live level of the last minute, as soft bars. Snoring-loud bars are tinted. */
function Level({ levels }: { levels: number[] }) {
  const N = 60;
  const bars = levels.slice(-N);
  const still = reducedMotion();
  return (
    <div class="level" aria-hidden="true">
      {Array.from({ length: N }, (_, i) => {
        const v = bars[bars.length - N + i] ?? 0;
        return <i key={i} class={v >= 12 ? 'hot' : ''} style={{ transform: `scaleY(${Math.min(1, 0.06 + v / 36)})`, transition: still ? 'none' : undefined }} />;
      })}
    </div>
  );
}

function NotRecording() {
  useStore(); // re-render once the cut-off night has been recovered
  const saved = peekRecovered()[0];
  return (
    <main class="screen rec">
      <TopBar back={{ name: 'home' }} />
      <div class="center-card">
        <span class="card__i"><Icon name="moon" /></span>
        <h1 class="title">{saved ? 'The recording stopped' : 'Nothing is recording'}</h1>
        <p class="lede">{saved ? 'The page was closed or reloaded, so recording stopped. Everything up to then was saved.' : 'Start a recording before bed and this screen keeps you company through the night.'}</p>
        <div class="hero__actions">
          {saved ? <>
            <Link to={{ name: 'night', id: saved.id }} class="btn btn--primary">See what was saved</Link>
            <Link to={{ name: 'setup' }} class="btn">Start again</Link>
          </> : <>
            <Link to={{ name: 'setup' }} class="btn btn--primary">Start tonight's recording</Link>
            <Link to={{ name: 'home' }} class="btn">Home</Link>
          </>}
        </div>
      </div>
    </main>
  );
}
