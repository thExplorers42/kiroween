import type { LiveWalk } from '../hooks/useRecorder';
import type { FollowerState } from '../lib/follower';
import { SHAKE_OFF_M } from '../lib/follower';
import { fmtClock, fmtDist, fmtInt } from '../lib/stats';

interface Props {
  live: LiveWalk | null;
  starting: boolean;
  error: string | null;
  st: FollowerState;
  caughtAtStart: boolean;
  now: number;
  calm: boolean;
  onStop: () => void;
  onCancel: () => void;
}

export function Recording({ live, starting, error, st, caughtAtStart, now, calm, onStop, onCancel }: Props) {
  const elapsed = live ? now - live.start : 0;
  const dist = live?.distance ?? 0;
  const pace = dist > 30 ? elapsed / 60000 / (dist / 1000) : null;
  const lose = Math.min(1, dist / SHAKE_OFF_M);
  return (
    <section className="rec" aria-live="polite" aria-label="Recording a walk">
      <div className="rec-head">
        <span className="rec-dot big" aria-hidden="true" />
        <span className="mono rec-label">{live?.simulated ? 'SIMULATED WALK · BLACKFORD HILL' : starting || !live?.points.length ? 'WAITING FOR GPS' : 'RECORDING'}</span>
        {live?.accuracy != null && !live.simulated && <span className="mono rec-acc">±{Math.round(live.accuracy)} m</span>}
      </div>
      <p className="rec-clock mono">{fmtClock(elapsed)}</p>
      <div className="rec-stats">
        <div><p className="tile-label">Distance</p><p className="mono tile-num">{fmtDist(dist)}</p></div>
        <div><p className="tile-label">Steps</p><p className="mono tile-num">{fmtInt(live?.steps ?? 0)}</p><p className="tile-sub">{live?.stepSource === 'motion' ? 'from motion sensor' : 'estimated from stride'}</p></div>
        <div><p className="tile-label">Pace</p><p className="mono tile-num">{pace ? `${Math.floor(pace)}:${String(Math.round((pace % 1) * 60)).padStart(2, '0')}` : '—'}</p><p className="tile-sub">min per km</p></div>
        <div><p className="tile-label">Lead</p><p className="mono tile-num accent">{fmtDist(st.lead)}</p><p className="tile-sub">growing as you walk</p></div>
      </div>
      {caughtAtStart && (
        <div className="lose">
          <p className="tile-label">{calm ? 'Get ahead again' : 'Lose it'}</p>
          <div className="bar red" role="progressbar" aria-valuenow={Math.round(lose * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to losing it">
            <span style={{ width: `${lose * 100}%` }} />
          </div>
          <p className="tile-sub">
            {lose >= 1 ? (calm ? 'Done. Finish the walk to bank it.' : 'It has lost your trail. Finish the walk.') : `${fmtDist(SHAKE_OFF_M - dist)} to go in this walk`}
          </p>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="rec-actions">
        <button className="walk-btn stop" onClick={onStop}>Finish walk</button>
        <button className="link" onClick={onCancel}>Discard</button>
      </div>
      {!live?.simulated && <p className="tile-sub center">Keep this screen open. Browsers pause location when the screen locks.</p>}
    </section>
  );
}
