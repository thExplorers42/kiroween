import { useState } from 'preact/hooks';
import { COPY } from '../copy';
import { deleteEverything } from '../night/nights';
import { Link, TopBar } from '../ui';

export function AboutScreen() {
  const [ask, setAsk] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <main class="screen about">
      <TopBar back={{ name: 'home' }} />
      <div class="prose">
        <h1 class="title title--big">How Night Watch listens</h1>
        <ol class="steps steps--plain">
          <li><div><b>It learns your room</b><p>The first minute measures how quiet the bedroom is. Everything after is compared with that.</p></div></li>
          <li><div><b>It marks snoring</b><p>Low, buzzy sounds in rhythm with breathing, clearly louder than the room.</p></div></li>
          <li><div><b>It marks possible breathing pauses</b><p>10 seconds or more of quiet after steady breathing, ended by a loud breath or a snort. Pauses that end quietly are left out, so it errs on the side of fewer.</p></div></li>
          <li><div><b>It keeps short clips</b><p>A few seconds around each moment, so you, or your doctor, can listen.</p></div></li>
        </ol>

        <h2 class="h3">{COPY.privacy}</h2>
        <p class="muted">{COPY.privacyLine} Nothing is uploaded: the page is not allowed to connect anywhere.</p>
        {done && <p class="banner banner--soft" role="status">Everything was deleted from this phone.</p>}
        {!ask ? <button type="button" class="btn btn--ghost" onClick={() => { setDone(false); setAsk(true); }}>Delete all nights and clips</button> : (
          <div class="confirm" role="group" aria-labelledby="wipe-q">
            <p id="wipe-q"><b>Delete every night, clip and answer from this phone?</b></p>
            <div class="confirm__row">
              <button type="button" class="btn btn--danger" onClick={() => void deleteEverything().then(() => { setAsk(false); setDone(true); })}>Delete everything</button>
              <button type="button" class="btn" onClick={() => setAsk(false)}>Cancel</button>
            </div>
          </div>
        )}

        <h2 class="h3">Credits</h2>
        <p class="muted small">{COPY.stopBang.credit}</p>
        <p class="muted small">Built on the body-signal kit, an open-source engine for phone sensors. <a href="https://github.com/thExplorers42/body-signal-kit" target="_blank" rel="noreferrer">Source code</a></p>
        <p><Link to={{ name: 'home' }} class="textlink">Back to start <span aria-hidden="true">→</span></Link></p>
      </div>
    </main>
  );
}
