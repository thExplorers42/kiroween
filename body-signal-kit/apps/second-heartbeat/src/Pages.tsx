import { useMemo, useState } from 'preact/hooks';
import type { StoredSession } from '@bsk/engine';
import type { HeartSummary } from './app';
import { homeModel } from './feeds';
import { Hero, Legend } from './Hero';
import { changeText, groupForList, type Ritual } from './log';
import { RitualCard } from './Result';
import type { CamError } from './Session';
import { Brand, Ghost, IconBack, IconCamera, IconTrash, IconWind, length, Says, time, when } from './ui';

const SOURCE_URL = 'https://github.com/thExplorers42/body-signal-kit';

/* ------------------------------------------------------------------ Home */

export function Home(p: { ritual: Ritual | null; notice: string | null; onStart(): void; onBreathe(): void }) {
  const sample = useMemo(homeModel, []);
  const back = !!p.ritual && p.ritual.total > 0;
  return (
    <main class="screen home" data-screen="home">
      <header class="top">
        <Brand />
        {back && <a class="link" href="#/sessions">Past sessions</a>}
      </header>
      <div class="home__grid">
        <Hero sample={sample} class="hero--home" label="A chart recorder writes two heartbeats: yours in black, and a slower one in green that yours drifts toward.">
          <Says class="says--hero" size={52}>{back ? 'Back again? I saved your spot.' : 'Hi. Breathe with me?'}</Says>
          <Legend you="You" other="The other heart" />
        </Hero>
        <div class="home__copy">
          {p.notice && <p class="notice" role="status">{p.notice}</p>}
          <h1>Meet the heartbeat next to yours.</h1>
          <p class="lede">Rest a fingertip on your camera. A slower heart appears. Breathe with it and watch yours follow.</p>
          <div class="actions">
            <button class="btn btn-primary" onClick={p.onStart}><IconCamera />Start with my camera</button>
            <button class="btn-quiet" onClick={p.onBreathe}>No camera? Breathe along anyway</button>
          </div>
          <p class="feature">Two minutes · Stays on your device</p>
          {back && <RitualCard r={p.ritual!} compact next={p.ritual!.otherStartsAt !== null ? `The other heart is waiting for you at ${p.ritual!.otherStartsAt} bpm.` : null} />}
        </div>
      </div>
      <footer class="foot">
        <a class="link" href="#/about">How it works</a>
        {!back && <a class="link" href="#/sessions">Past sessions</a>}
      </footer>
    </main>
  );
}

/* ------------------------------------------------------------------ Camera problems */

const ERRORS: Record<CamError, { title: string; body: string; retry: boolean }> = {
  denied: { title: 'The camera is blocked', body: 'Allow the camera for this page, then try again.', retry: true },
  nocamera: { title: 'No camera found', body: 'This device has no camera we can use. You can still breathe along with the other heart.', retry: false },
  busy: { title: 'The camera is busy', body: 'Another app or tab may be using it. Close it, then try again.', retry: true },
  insecure: { title: 'The camera needs a secure page', body: 'Open this page over https to use the camera.', retry: false },
  stopped: { title: 'The camera stopped', body: 'Your browser turned the camera off. Start again when you are ready.', retry: true },
  unknown: { title: 'The camera did not open', body: 'This browser could not start it. Try again, or breathe along without it.', retry: true },
};

export function CameraProblem(p: { error: CamError; again?: boolean; onRetry(): void; onBreathe(): void; onHome(): void }) {
  const e = ERRORS[p.error];
  return (
    <main class="screen problem" data-screen="problem">
      <header class="top"><Brand /></header>
      <div class="card problem__card" role="alert">
        <Ghost size={88} />
        {p.again && <p class="chip chip--strong" role="status">Still {p.error === 'denied' ? 'blocked' : 'not working'}</p>}
        <h1>{e.title}</h1>
        <p>{e.body}</p>
        {p.error === 'denied' && (
          <ul class="howto">
            <li><b>iPhone, Safari:</b> tap <b>aA</b> in the address bar, then Website Settings, Camera, Allow.</li>
            <li><b>Android, Chrome:</b> tap the icon left of the address, then Permissions, Camera, Allow.</li>
            <li><b>Computer:</b> click the camera or lock icon in the address bar and allow the camera.</li>
          </ul>
        )}
        <div class="actions actions--stack">
          {e.retry ? (
            <>
              <button class="btn btn-primary" onClick={p.onRetry}><IconCamera />Try again</button>
              <button class="btn btn-soft" onClick={p.onBreathe}><IconWind />Breathe along instead</button>
            </>
          ) : (
            <button class="btn btn-primary" onClick={p.onBreathe}><IconWind />Breathe along instead</button>
          )}
          <button class="btn-quiet" onClick={p.onHome}>Back to start</button>
        </div>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ Past sessions */

export function History(p: {
  sessions: StoredSession<HeartSummary>[] | null; ritual: Ritual | null; persistent: boolean;
  onDelete(id: string): void; onUndo(): void; undo: string | null; onClear(): void; onStart(): void; onBreathe(): void;
}) {
  const groups = useMemo(() => (p.sessions ? groupForList(p.sessions, Date.now()) : []), [p.sessions]);
  const [confirming, setConfirming] = useState(false);
  return (
    <main class="screen history" data-screen="history">
      <header class="top">
        <a class="icon-btn" href="#/" aria-label="Back to start"><IconBack /></a>
        <h1 class="top__title">Past sessions</h1>
        <span class="top__spacer" />
      </header>
      <div class="history__body">
        {p.sessions === null && <p class="muted">Loading…</p>}
        {p.sessions?.length === 0 && (
          <div class="card empty">
            <Ghost size={96} />
            <h2>Nothing here yet</h2>
            <p>Each session you finish is kept here, on this device only.</p>
            <div class="actions actions--stack">
              <button class="btn btn-primary" onClick={p.onStart}><IconCamera />Start with my camera</button>
              <button class="btn-quiet" onClick={p.onBreathe}>No camera? Breathe along anyway</button>
            </div>
          </div>
        )}
        {!!p.sessions?.length && (
          <>
            {p.ritual && <RitualCard r={p.ritual} />}
            {groups.map((g) => (
              <section key={g.title} class="group" aria-label={g.title}>
                <h2>{g.title}</h2>
                <ul class="rows">
                  {g.entries.map((e) => (
                    <li key={e.id} class="row-item">
                      <a class="row-item__main" href={`#/result/${e.id}`}>
                        <span class={`row-item__icon ${e.kind}`} aria-hidden="true">{e.kind === 'breathe' ? <IconWind /> : <IconCamera />}</span>
                        <span class="row-item__text">
                          <b>{e.kind === 'breathe' ? 'Breathed along' : e.before !== null && e.after !== null ? `${e.before} → ${e.after} bpm` : e.before !== null ? `${e.before} bpm before` : 'Reading unclear'}</b>
                          <span>{[g.title === 'Today' || g.title === 'Yesterday' ? time(e.startedAt) : when(e.startedAt), length(e.seconds), e.kind === 'camera' && e.change !== null ? changeText(e) : null, e.kind === 'breathe' && e.phantomEnd !== null ? `other heart at ${e.phantomEnd}` : null].filter(Boolean).join(' · ')}</span>
                        </span>
                      </a>
                      <button class="icon-btn icon-btn--flat" onClick={() => p.onDelete(e.id)} aria-label={`Delete the session from ${when(e.startedAt)}`}><IconTrash /></button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div class="history__foot">
              {!p.persistent && <p class="muted">This browser window won't keep sessions after it closes.</p>}
              {confirming ? (
                <div class="card confirm" role="alertdialog" aria-label="Delete all sessions?">
                  <b>Delete all {p.sessions.length} {p.sessions.length === 1 ? 'session' : 'sessions'}?</b>
                  <div class="confirm__row">
                    <button class="btn btn-soft btn--sm" onClick={() => setConfirming(false)}>Keep them</button>
                    <button class="btn btn-danger btn--sm" onClick={() => { setConfirming(false); p.onClear(); }}>Delete all</button>
                  </div>
                </div>
              ) : (
                <button class="btn-quiet" onClick={() => setConfirming(true)}>Delete all sessions</button>
              )}
            </div>
          </>
        )}
      </div>
      {p.undo && (
        <div class="toast" role="status">
          <span>{p.undo}</span>
          <button class="link link--light" onClick={p.onUndo}>Undo</button>
        </div>
      )}
    </main>
  );
}

/* ------------------------------------------------------------------ About */

export function About() {
  return (
    <main class="screen about" data-screen="about">
      <header class="top">
        <a class="icon-btn" href="#/" aria-label="Back to start"><IconBack /></a>
        <h1 class="top__title">How it works</h1>
        <span class="top__spacer" />
      </header>
      <div class="about__body">
        <section class="card about__steps">
          <ol>
            <li><b>Your fingertip on the camera.</b> Each heartbeat changes how much of the flash's light shines through your finger. The camera sees that tiny flicker and counts it.</li>
            <li><b>A slower heart joins you.</b> After 20 seconds it starts a few beats below yours, beating where you can see and hear it.</li>
            <li><b>Breathe in for 4, out for 6.</b> When your pulse stays close to it for 10 seconds, it steps a little lower. Follow it down.</li>
          </ol>
        </section>
        <section class="about__cols">
          <div class="card">
            <h2>What it helps you notice</h2>
            <p>How your pulse moves while you breathe slowly, and where it settles after two minutes. Some evenings it drops a few beats, some it doesn't. When the camera can't read you clearly, the app says so instead of guessing.</p>
          </div>
          <div class="card">
            <h2>Tips</h2>
            <ul>
              <li>Rest your arm on a table and touch the camera lightly.</li>
              <li>Cold fingers are hard to read. Warm your hands first.</li>
              <li>No flashlight? Sit with a bright lamp behind your hand.</li>
              <li>If you feel dizzy, stop and breathe normally.</li>
            </ul>
          </div>
          <div class="card">
            <h2>Stays on your device</h2>
            <p>The camera picture never leaves your device; only its colour is used, then thrown away. Sessions are saved in this browser. No account, no uploads. Delete them any time in Past sessions.</p>
          </div>
        </section>
        <section class="card built">
          <h2>How it's built</h2>
          <p>Your browser does all the work: it counts each beat from the colour of your fingertip and only shows a number when the beat is steady. The app is open source and was built with Kiro, an AI coding tool.</p>
          <p><a class="link" href={SOURCE_URL} target="_blank" rel="noreferrer">See the source code</a></p>
        </section>
      </div>
    </main>
  );
}
