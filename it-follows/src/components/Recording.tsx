import type { LiveWalk, RecProblem } from '../hooks/useRecorder';
import type { FollowerState, Trail } from '../lib/follower';
import { SHAKE_OFF_M } from '../lib/follower';
import type { RibbonRow } from '../lib/ribbon';
import { fmtClock, fmtInt } from '../lib/stats';
import { Ribbon, fmtShort } from './Ribbon';
import { bigLead } from './Home';

interface Props {
  live: LiveWalk | null;
  starting: boolean;
  problem: RecProblem;
  st: FollowerState;
  trail: Trail;
  rows: RibbonRow[];
  street: string | null;
  caughtAtStart: boolean;
  now: number;
  calm: boolean;
  /** Seconds with a fix but no movement: offer the sample to someone at a desk. */
  stillFor: number;
  onSample: () => void;
}

export function Recording({ live, starting, problem, st, trail, rows, street, caughtAtStart, now, calm, stillFor, onSample }: Props) {
  const elapsed = live ? Math.max(0, now - live.start) : 0;
  const dist = live?.distance ?? 0;
  const waiting = !live?.simulated && !live?.stepsOnly && (starting || !live?.points.length);
  const lose = Math.min(1, dist / SHAKE_OFF_M);
  const big = bigLead(st.lead);
  const status = live?.simulated
    ? 'Sample walk'
    : live?.stepsOnly
      ? 'Counting steps'
      : waiting
        ? problem === 'nofix' ? 'No GPS yet. Step outside.' : 'Finding you…'
        : 'Recording';

  return (
    <section className="rec" aria-label="Walk in progress">
      <div className="rec-head">
        <span className={`rec-dot ${waiting ? 'wait' : ''}`} aria-hidden="true" />
        <span className="rec-status" role="status">{status}</span>
        <span className="rec-clock num" aria-label={`Time ${fmtClock(elapsed)}`}>{fmtClock(elapsed)}</span>
      </div>

      <div className="hero">
        <h1 className="big" aria-live="polite" aria-label={`${fmtShort(st.lead)} ahead of it`}>
          <b className="d num" aria-hidden="true">{big.n}</b>
          <span aria-hidden="true">{big.u} ahead of it</span>
        </h1>
        <p className="line">
          {dist >= 10 ? <><strong>+{fmtShort(dist)}</strong> this walk. </> : null}
          {live?.stepsOnly ? 'Location is off, so It follows your steps off the map.' : 'Every metre you walk, It has to walk too.'}
        </p>
      </div>

      <div className="tiles">
        <div><span>Distance</span><b className="num">{fmtShort(dist)}</b></div>
        <div><span>Steps</span><b className="num">{fmtInt(live?.steps ?? 0)}</b></div>
        <div><span>Min per km</span><b className="num">{pace(elapsed, dist)}</b></div>
      </div>

      {caughtAtStart && (
        <div className={`shake ${lose >= 1 ? 'done' : ''}`}>
          <b>{lose >= 1 ? (calm ? 'You got ahead.' : 'It lost your trail.') : calm ? 'Get ahead again' : 'Shake it off'}</b>
          <div className="shake-bar" role="progressbar" aria-valuenow={Math.round(lose * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to losing it">
            <span style={{ width: `${lose * 100}%` }} />
          </div>
          <small>{lose >= 1 ? 'Finish the walk to keep it that way.' : `${fmtShort(SHAKE_OFF_M - dist)} to go in this walk`}</small>
        </div>
      )}

      {stillFor > 25 && !live?.simulated && !waiting && dist < 20 && (
        <p className="hint">
          Not moving? Your walk starts counting once you set off.{' '}
          <button className="link" onClick={onSample}>Watch a sample walk instead</button>
        </p>
      )}

      <Ribbon trail={trail} rows={rows} street={street} now={now} caught={false} />
      {!live?.simulated && <p className="note">Keep this screen open while you walk.</p>}
    </section>
  );
}

/** Minutes per km, "11:21", or a dash until there is enough distance. */
function pace(ms: number, m: number): string {
  if (m < 50 || ms < 30_000) return '–';
  const minPerKm = ms / 60000 / (m / 1000);
  if (minPerKm > 99) return '–';
  const whole = Math.floor(minPerKm);
  return `${whole}:${String(Math.round((minPerKm - whole) * 60) % 60).padStart(2, '0')}`;
}
