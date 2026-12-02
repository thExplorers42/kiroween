import { useEffect, useState } from 'preact/hooks';
import { COPY } from '../copy';
import { BackLink, Bar, type Go } from '../ui';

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

const STEPS = [
  { t: 'Plug the phone in', d: 'The screen stays on all night, so it needs power.' },
  { t: 'Put it on the bedside table', d: "Within an arm's length of your head, microphone towards you, screen up or down." },
  { t: 'Turn on Do Not Disturb', d: 'Calls and alerts would wake you and end up on the tape.' },
  { t: 'Sharing the bed?', d: 'The tape hears both of you. Mention it to the doctor with the printout.' },
];

export function Setup({ go }: { go: Go }) {
  const perm = useMicPermission();
  const secure = window.isSecureContext;
  const hasMic = !!navigator.mediaDevices?.getUserMedia;
  const wake = 'wakeLock' in navigator;
  const micState = !secure || !hasMic ? ['bad', 'Microphone not available here'] : perm === 'granted' ? ['ok', 'Microphone allowed'] : perm === 'denied' ? ['bad', 'Microphone blocked'] : ['warn', 'Microphone: the browser will ask'];
  return (
    <main class="screen">
      <Bar left={<BackLink onClick={() => go({ name: 'home' })} />} title="Before you sleep" />
      <div class="split">
        <div class="stack sticky">
          <Bedside />
          <ul class="status" aria-label="Device check">
            <li class={micState[0]}><i aria-hidden="true" />{micState[1]}</li>
            <li class={wake ? 'ok' : 'warn'}><i aria-hidden="true" />{wake ? 'Screen can stay on' : 'Screen may lock'}</li>
          </ul>
        </div>
        <div class="stack">
          <h1 class="h1">Set up the phone</h1>
          <ol class="steps">
            {STEPS.map((s) => <li key={s.t}><div><b>{s.t}</b><p>{s.d}</p></div></li>)}
          </ol>
          <div class="note">
            <p><strong>{COPY.beforeMic}</strong></p>
            <p>The first minute is used to learn how quiet your room is. Keep the page open; a locked screen stops the recording.</p>
          </div>
          {!wake && <p class="warn">This browser cannot keep the screen on. Set auto-lock to "never" for tonight, or the recording will stop when the screen locks.</p>}
          {perm === 'denied' && <p class="warn">The microphone is blocked for this site. Allow it in your browser's site settings, then come back.</p>}
          {(!secure || !hasMic) && <p class="warn">This page cannot use a microphone here. Open it over https in a current browser, or play the sample night.</p>}
          <div class="actions">
            <button class="btn btn--primary" onClick={() => go({ name: 'watch', mode: 'live' })}><span class="btn__dot" aria-hidden="true" />Start listening</button>
            <button class="btn" onClick={() => go({ name: 'watch', mode: 'demo' })}>Try the sample night first</button>
          </div>
        </div>
      </div>
    </main>
  );
}

/** Placement diagram, drawn like an IR view of the bedroom: hot surfaces bright, room dark. */
function Bedside() {
  return (
    <svg class="diagram" viewBox="0 0 400 300" role="img" aria-label="Diagram: the phone lies on the bedside table, about half a metre from the sleeper's head, microphone end towards the pillow.">
      <defs>
        <radialGradient id="illum" cx="50%" cy="42%" r="70%">
          <stop offset="0" stop-color="#3a463d" />
          <stop offset="0.6" stop-color="#151b17" />
          <stop offset="1" stop-color="#050605" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#illum)" />
      {/* bed */}
      <rect x="150" y="120" width="230" height="130" rx="8" fill="#2b352e" stroke="#7f8f81" />
      <rect x="160" y="132" width="70" height="44" rx="14" fill="#dfe9db" opacity="0.9" />
      <path d="M232 150 h140 v92 h-140 z" fill="#4c5a4f" />
      <circle cx="196" cy="152" r="17" fill="#c9d6c4" />
      {/* nightstand + phone */}
      <rect x="40" y="128" width="84" height="84" rx="4" fill="#1d241f" stroke="#7f8f81" />
      <rect x="66" y="150" width="20" height="38" rx="4" fill="#0b0d0c" stroke="#dfe9db" stroke-width="1.5" />
      <circle cx="76" cy="152" r="2.4" fill="#ecd27a" />
      {/* reach */}
      <path d="M80 148 Q 130 100 178 140" fill="none" stroke="#ecd27a" stroke-width="1.5" stroke-dasharray="4 5" />
      <text x="96" y="104" fill="#ecd27a" font-family="IBM Plex Mono, monospace" font-size="13">≈ 50 cm</text>
      <text x="40" y="232" fill="#9ba59c" font-family="IBM Plex Mono, monospace" font-size="12">PHONE · MIC TOWARDS HEAD</text>
      <text x="14" y="28" fill="#f2f6ef" font-family="VT323, monospace" font-size="22">PLACEMENT</text>
    </svg>
  );
}
