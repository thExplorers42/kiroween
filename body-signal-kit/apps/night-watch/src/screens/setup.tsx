import { useEffect, useState } from 'preact/hooks';
import { SensorError } from '@bsk/engine';
import { COPY } from '../copy';
import { openStore } from '../night/nights';
import { activeRecording, Recording } from '../night/session';
import { announce, Icon, Link, navigate, TopBar, type IconName } from '../ui';

type Perm = 'granted' | 'prompt' | 'denied' | 'unknown';

function useMicPermission(): Perm {
  const [perm, setPerm] = useState<Perm>('unknown');
  useEffect(() => {
    let status: PermissionStatus | null = null;
    const update = () => status && setPerm(status.state as Perm);
    navigator.permissions?.query({ name: 'microphone' as PermissionName })
      .then((s) => { status = s; update(); s.addEventListener('change', update); })
      .catch(() => setPerm('unknown'));
    return () => status?.removeEventListener('change', update);
  }, []);
  return perm;
}

/** Charging state where the Battery Status API exists (Chrome, Android); null elsewhere. */
function useCharging(): boolean | null {
  const [charging, setCharging] = useState<boolean | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ charging: boolean; addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void }> };
    let bat: Awaited<ReturnType<NonNullable<typeof nav.getBattery>>> | null = null;
    const f = () => bat && setCharging(bat.charging);
    nav.getBattery?.().then((b) => { bat = b; f(); b.addEventListener('chargingchange', f); }).catch(() => undefined);
    return () => bat?.removeEventListener('chargingchange', f);
  }, []);
  return charging;
}

const STEPS: { icon: IconName; t: string; d: string }[] = [
  { icon: 'plug', t: 'Plug it in', d: 'The screen stays on all night, so it needs power.' },
  { icon: 'phone', t: 'Face down by your bed', d: "On the nightstand, about an arm's length from your head." },
  { icon: 'moon', t: 'Do Not Disturb on', d: 'Leave this page open. Calls and alerts would end up on the recording.' },
];

export function Setup() {
  const perm = useMicPermission();
  const charging = useCharging();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SensorError | null>(null);
  const hasMic = !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
  const blocked = error?.code === 'denied' || (perm === 'denied' && !error);
  const noMic = !hasMic || error?.code === 'unavailable' || error?.code === 'insecure';

  // A recording already running: this screen has nothing to set up.
  useEffect(() => { if (activeRecording()) navigate({ name: 'recording' }, { replace: true }); }, []);

  const start = async () => {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const store = await openStore();
      await Recording.start(store);
      announce('Recording started.');
      navigate({ name: 'recording' }, { replace: true });
    } catch (e) {
      setError(e instanceof SensorError ? e : new SensorError('unknown', String((e as Error)?.message ?? e)));
      setBusy(false);
    }
  };

  if (noMic) return <NoMic insecure={!window.isSecureContext || error?.code === 'insecure'} />;

  return (
    <main class="screen setup">
      <TopBar back={{ name: 'home' }} />
      <div class="setup__grid">
        <div class="setup__main">
          <h1 class="title">Before you sleep</h1>
          <ol class="steps">
            {STEPS.map((s) => (
              <li key={s.t}>
                <span class="steps__i"><Icon name={s.icon} /></span>
                <div><b>{s.t}</b><p>{s.d}</p></div>
                {s.icon === 'plug' && charging !== null && <span class={`chip ${charging ? 'chip--ok' : 'chip--warn'}`}>{charging ? 'Charging' : 'Not charging'}</span>}
              </li>
            ))}
          </ol>
        </div>

        <aside class="setup__side">
          {blocked ? <Blocked onRetry={() => void start()} busy={busy} /> : (
            <div class="card card--mic">
              <span class="card__i"><Icon name="mic" /></span>
              <h2 class="h3">{perm === 'granted' ? 'Microphone is on' : 'Next: the microphone'}</h2>
              <p class="muted">{perm === 'granted' ? COPY.privacyLine : COPY.micWhy}</p>
              <button type="button" class="btn btn--primary btn--big" disabled={busy} onClick={() => void start()}>
                <span class="recdot recdot--still" aria-hidden="true" />{busy ? 'Starting…' : 'Start recording'}
              </button>
              {error && error.code === 'unknown' && <p class="note" role="alert">{error.message} Try again.</p>}
              <p class="small muted">The first minute learns how quiet your room is.</p>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}

function Blocked({ onRetry, busy }: { onRetry: () => void; busy: boolean }) {
  return (
    <div class="card card--warn" role="alert">
      <span class="card__i"><Icon name="mic" /></span>
      <h2 class="h3">The microphone is blocked</h2>
      <p class="muted">Night Watch needs it to hear the night. To allow it:</p>
      <ol class="mini-steps">
        <li>Tap the icon next to the address bar (a lock or "aA").</li>
        <li>Set <b>Microphone</b> to <b>Allow</b>.</li>
        <li>Come back and tap Try again.</li>
      </ol>
      <button type="button" class="btn btn--primary" disabled={busy} onClick={onRetry}>{busy ? 'Starting…' : 'Try again'}</button>
      <Link to={{ name: 'night', id: 'sample' }} class="textlink">Meanwhile, see a recorded night <span aria-hidden="true">→</span></Link>
    </div>
  );
}

function NoMic({ insecure }: { insecure: boolean }) {
  const url = location.host;
  return (
    <main class="screen setup">
      <TopBar back={{ name: 'home' }} />
      <div class="center-card">
        <span class="card__i"><Icon name="phone" /></span>
        <h1 class="title">Record on your phone</h1>
        <p class="lede">{insecure ? 'This page cannot use a microphone here.' : 'No microphone was found on this device.'} Open Night Watch on the phone you keep by your bed:</p>
        <p class="urlbox mono">{url}</p>
        <div class="hero__actions">
          <Link to={{ name: 'night', id: 'sample' }} class="btn btn--primary">See a recorded night</Link>
          <Link to={{ name: 'home' }} class="btn">Back to start</Link>
        </div>
      </div>
    </main>
  );
}
