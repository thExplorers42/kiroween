import type { FollowerState, Trail, TrailPoint } from '../lib/follower';
import { fmtDist, fmtInt, whenPhrase, type DayStat } from '../lib/stats';
import type { Settings } from '../lib/types';
import { etaLine, whereLine } from '../lib/copy';
import { Heartbeat, bpmFor, proximity } from './Heartbeat';
import type { Focus } from './MapView';

interface Props {
  st: FollowerState;
  trail: Trail;
  itPoint: TrailPoint | null;
  street: string | null;
  now: number;
  settings: Settings;
  today: DayStat;
  streak: number;
  bank: number;
  demo: boolean;
  onWalk: () => void;
  onRest: () => void;
  onGlimpse: () => void;
  onTape: () => void;
  onFocus: (k: Focus['kind']) => void;
  onSkip: (ms: number) => void;
  onReset: () => void;
  onLeaveDemo: () => void;
}

export function Today(p: Props) {
  const { st, settings, now } = p;
  const level = proximity(st.eta, st.caught);
  const bpm = bpmFor(level, settings.calm);
  const hasWalks = p.trail.walks.length > 0;
  const safeFor = settings.paceMPerDay; // one day of Its walking
  const need = Math.max(0, safeFor - st.lead);
  const needSteps = Math.ceil(need / settings.strideM);
  const goalPct = Math.min(1, p.today.steps / settings.goalSteps);
  const tone = st.caught ? 'caught' : level > 0.66 ? 'near' : level > 0.33 ? 'mid' : 'far';

  return (
    <section className="today" aria-labelledby="lead-title">
      {p.demo && (
        <div className="demo-bar" role="group" aria-label="Demo controls">
          <span className="demo-tag mono">DEMO · EDINBURGH WEEK</span>
          <div className="demo-actions">
            <button className="chip" onClick={() => p.onSkip(6 * 3_600_000)}>Skip 6 h</button>
            <button className="chip" onClick={() => p.onSkip(24 * 3_600_000)}>Skip a day</button>
            <button className="chip ghost" onClick={p.onReset}>Reset</button>
          </div>
        </div>
      )}

      <div className={`lead-card tone-${tone}`}>
        {hasWalks ? (
          <>
            <p className="eyebrow">{st.caught ? (settings.calm ? 'Caught up' : 'It is here') : 'Your lead'}</p>
            <h1 id="lead-title" className="lead-num mono">
              {st.caught ? '0 m' : fmtDist(st.lead)}
            </h1>
            <p className="where">{whereLine({ st, trail: p.trail, itPoint: p.itPoint, street: p.street, now, calm: settings.calm })}</p>
            <p className="eta">{etaLine(st, now, settings.calm)}</p>
            <Heartbeat
              bpm={bpm}
              level={level}
              calm={settings.calm}
              sound={settings.sound}
              label={`Proximity ${Math.round(level * 100)} percent`}
            />
            <div className="map-btns" role="group" aria-label="Map view">
              <button className="chip" onClick={() => p.onFocus('it')}><span className="dot it" />Find It</button>
              <button className="chip" onClick={() => p.onFocus('you')}><span className="dot you" />Me</button>
              <button className="chip" onClick={() => p.onFocus('all')}>All walks</button>
              {settings.glimpses && !settings.calm && !st.caught && p.itPoint && !p.itPoint.offMap && (
                <button className="chip" onClick={p.onGlimpse}><span className="rec-dot" />Last seen</button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="eyebrow">Your lead</p>
            <h1 id="lead-title" className="lead-num mono">0 m</h1>
            <p className="where">{settings.calm ? 'Nothing is following yet.' : 'Nothing is following you. Yet.'}</p>
            <p className="eta">
              Record your first walk. When you finish, something starts walking it too, at {fmtDist(settings.paceMPerDay)} a day.
            </p>
          </>
        )}
      </div>

      <button className={`walk-btn ${st.caught ? 'urgent' : ''}`} onClick={p.onWalk}>
        <span className="walk-btn-dot" aria-hidden="true" />
        {p.demo ? 'Start a walk (simulated)' : st.caught ? 'Walk 1 km to lose it' : 'Start a walk'}
      </button>

      <div className="today-grid">
        <div className="tile">
          <p className="tile-label">Today</p>
          <p className="tile-num mono">{fmtInt(p.today.steps)}</p>
          <div className="bar" role="progressbar" aria-valuenow={Math.round(goalPct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Daily goal">
            <span style={{ width: `${goalPct * 100}%` }} />
          </div>
          <p className="tile-sub">of {fmtInt(settings.goalSteps)} steps</p>
        </div>
        <div className="tile">
          <p className="tile-label">Safe day</p>
          {hasWalks && need > 0 ? (
            <>
              <p className="tile-num mono">{fmtDist(need)}</p>
              <p className="tile-sub">about {fmtInt(needSteps)} steps buys a full day ahead</p>
            </>
          ) : hasWalks ? (
            <>
              <p className="tile-num mono ok">Safe</p>
              <p className="tile-sub">until {whenPhrase(now + st.eta, now)}</p>
            </>
          ) : (
            <>
              <p className="tile-num mono">—</p>
              <p className="tile-sub">starts after your first walk</p>
            </>
          )}
        </div>
        <div className="tile">
          <p className="tile-label">Streak</p>
          <p className="tile-num mono">{p.streak}<span className="unit"> {p.streak === 1 ? 'day' : 'days'}</span></p>
          <p className="tile-sub">goal met in a row</p>
        </div>
        <div className="tile">
          <p className="tile-label">Rest days banked</p>
          <p className="tile-num mono">{p.bank}</p>
          {p.bank > 0 && !st.stalledUntil ? (
            <button className="link" onClick={p.onRest}>Spend one: it waits 24 h</button>
          ) : (
            <p className="tile-sub">earn one with {fmtInt(settings.goalSteps * 1.5)} steps in a day</p>
          )}
        </div>
      </div>

      {hasWalks && (
        <button className="tape-btn" onClick={p.onTape}>
          <span className="tape-icon" aria-hidden="true"><span /><span /></span>
          <span>
            <strong>Watch this week's tape</strong>
            <small>The chase so far, replayed on your streets</small>
          </span>
        </button>
      )}

      {p.demo && (
        <p className="demo-note">
          You are looking at a sample week. <button className="link" onClick={p.onLeaveDemo}>Track my own walks</button>
        </p>
      )}
    </section>
  );
}
