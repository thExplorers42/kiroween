import { useState } from 'preact/hooks';
import type { LocalStore } from '@bsk/engine';
import { COPY } from '../copy';
import { loadScreening, saveScreening, type Screening } from '../screening';
import { BackLink, Bar, type Go } from '../ui';

export function ScreeningView({ onBack }: { onBack(): void }) {
  const [scr, setScr] = useState<Screening>(loadScreening);
  const update = (next: Screening) => { setScr(next); saveScreening(next); };
  const toggle = (id: string) => update({ ...scr, signs: scr.signs.includes(id) ? scr.signs.filter((x) => x !== id) : [...scr.signs, id] });
  return (
    <main class="screen screen--narrow">
      <Bar left={<BackLink onClick={onBack} />} title="Screening" />
      <h1 class="h1">{COPY.signposting.title}</h1>
      <p class="lede">{COPY.signposting.body[0]}</p>
      {COPY.signposting.body.slice(1).map((p, i) => <p key={i} class="muted">{p}</p>)}
      <p class="cite">{COPY.signposting.source}</p>

      <section class="stack" aria-labelledby="signs-h">
        <h2 id="signs-h" class="h2">Signs that apply to you</h2>
        <ul class="checklist">
          {COPY.signs.map((s) => (
            <li key={s.id}><label><input type="checkbox" checked={scr.signs.includes(s.id)} onChange={() => toggle(s.id)} /><span>{s.text}</span></label></li>
          ))}
        </ul>
        <p class="muted small">{COPY.signsNote}</p>
      </section>

      <section class="stack" aria-labelledby="sb-h">
        <h2 id="sb-h" class="h2">{COPY.stopBang.name}</h2>
        <p class="muted">{COPY.stopBang.blurb}</p>
        <a class="btn" href={COPY.stopBang.url} target="_blank" rel="noreferrer">Take STOP-Bang at stopbang.ca <span aria-hidden="true">↗</span></a>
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
          <div class="band" role="status">
            <p style={{ margin: 0 }}><strong>{COPY.stopBang.result(scr.stopBang)}</strong> {COPY.stopBang.band(scr.stopBang)}</p>
            <p class="muted small" style={{ marginTop: '6px' }}>{COPY.reportSignpost}</p>
          </div>
        )}
        <p class="cite">{COPY.stopBang.credit}</p>
      </section>
      <p class="muted small">Your answers stay in this browser and appear on the printout.</p>
    </main>
  );
}

export function About({ store, go }: { store: LocalStore | null; go: Go }) {
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const wipe = async () => {
    await store?.clear().catch(() => undefined);
    try { localStorage.removeItem('night-watch.screening'); } catch { /* storage blocked */ }
    setConfirm(false); setDone(true);
  };
  return (
    <main class="screen screen--narrow">
      <Bar left={<BackLink onClick={() => go({ name: 'home' })} />} title="About" />
      <h1 class="h1">About Night Watch</h1>
      <p class="lede">{COPY.wellness}</p>
      <p class="muted">{COPY.notMedical}</p>
      <p class="warn">{COPY.emergency}</p>

      <section class="stack" aria-labelledby="how-h">
        <h2 id="how-h" class="h2">How it listens</h2>
        <ol class="steps">
          <li><div><b>Learns the room</b><p>For the first minute it measures how quiet your bedroom is. Everything after that is measured against that floor.</p></div></li>
          <li><div><b>Marks snoring</b><p>Loud, low, buzzy sounds in rhythm with breathing, at least 12 dB over the room.</p></div></li>
          <li><div><b>Marks possible breathing pauses</b><p>A silence of 10 seconds or more after regular breathing, ended by a loud breath or snort. Pauses that end quietly are not flagged, on purpose, so it misses some.</p></div></li>
          <li><div><b>Keeps short clips</b><p>A few seconds of sound around each event, so you or a doctor can listen.</p></div></li>
        </ol>
        <p class="muted small">{COPY.perHourNote}</p>
      </section>

      <section class="stack" aria-labelledby="priv-h">
        <h2 id="priv-h" class="h2">Your data</h2>
        <p class="muted">{COPY.privacy}</p>
        <p class="muted"><strong style={{ color: 'var(--text)', fontWeight: 500 }}>{COPY.savedHere}</strong></p>
        {done && <p class="band" role="status">Everything was deleted from this phone.</p>}
        {!confirm
          ? <button class="btn" onClick={() => { setDone(false); setConfirm(true); }}>Delete everything</button>
          : (
            <div class="confirm" role="group" aria-labelledby="wipe-q">
              <p id="wipe-q">Delete every tape, clip and screening answer from this phone?</p>
              <div class="confirm__row">
                <button class="btn" onClick={() => void wipe()}>Delete everything</button>
                <button class="btn" onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            </div>
          )}
      </section>

      <section class="stack" aria-labelledby="credit-h">
        <h2 id="credit-h" class="h2">Credits</h2>
        <p class="cite">{COPY.stopBang.credit}</p>
        <p class="cite">{COPY.signposting.source}</p>
        <p class="cite">Built on the body-signal kit, an open-source engine for phone sensors. <a href="https://github.com/thExplorers42/body-signal-kit" target="_blank" rel="noreferrer">Source code</a></p>
      </section>
    </main>
  );
}
