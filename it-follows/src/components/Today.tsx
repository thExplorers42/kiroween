import type { FollowerState, Trail, TrailPoint } from '../lib/follower';
import { fmtDist, fmtInt, splitDist, whenPhrase, type DayStat } from '../lib/stats';
import type { Settings } from '../lib/types';
import type { HauntTier } from '../lib/tier';
import { etaLine, whereLine } from '../lib/copy';
import { Heartbeat, bpmFor, proximity } from './Heartbeat';
import type { Focus } from './MapView';

interface Props {
  st: FollowerState;
  trail: Trail;
  itPoint: TrailPoint | null;
  street: string | null;
  now: number;
  /** Effective settings: `calm` already follows the Haunt tier. */
  settings: Settings;
  tier: HauntTier;
  /** Cold echo strength, 0..1. */
  echo: number;
  motionOff: boolean;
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
  const need = Math.max(0, settings.paceMPerDay - st.lead);
  const needSteps = Math.ceil(need / settings.strideM);
  const goalPct = Math.min(1, p.today.steps / settings.goalSteps);
  const tone = st.caught ? 'caught' : level > 0.66 ? 'near' : level > 0.33 ? 'mid' : 'far';
  const big = splitDist(st.caught ? 0 : st.lead);

  return (
    <section className="today" aria-labelledby="lead-title">
      {p.demo && (
        <div className="demo-bar" role="group" aria-label="Demo controls">
          <span className="lab">Demo · Edinburgh week</span>
          <span className="demo-actions">
            <button className="cmd" onClick={() => p.onSkip(6 * 3_600_000)}>+6 h</button>
            <button className="cmd" onClick={() => p.onSkip(24 * 3_600_000)}>+1 day</button>
            <button className="cmd" onClick={p.onReset}>Reset</button>
          </span>
        </div>
      )}

      <div className={`readout tone-${tone}`}>
        <p className="lab">
          {!hasWalks ? 'Your lead' : st.caught ? (settings.calm ? 'Caught up' : 'Lead · 0 m · lamps out') : st.stalledUntil ? (st.stallReason === 'rest-day' ? 'Your lead · rest day' : 'Your lead · It lost your trail') : 'Your lead'}
        </p>
        <h2 id="lead-title" className="lead" aria-label={!hasWalks ? 'Nothing behind you yet' : st.caught ? 'Lead: none, It caught up' : `Lead: ${fmtDist(st.lead)}`}>
          <span className="lead-n" aria-hidden="true">{hasWalks ? big.n : '—'}</span>
          <span className="lead-u" aria-hidden="true">
            {!hasWalks ? <>nothing<br />behind<br />you yet</> : st.caught ? <>{big.u}<br />it is<br />here</> : <>{big.u}<br />behind<br />you</>}
          </span>
        </h2>
        {hasWalks ? (
          <>
            <p className="where">{whereLine({ st, trail: p.trail, itPoint: p.itPoint, street: p.street, now, calm: settings.calm })}</p>
            <p className="eta">{etaLine(st, now, settings.calm)}</p>
          </>
        ) : (
          <>
            <p className="where">{settings.calm ? 'Nothing is following yet.' : 'Yet.'}</p>
            <p className="eta">Record your first walk. When you finish, something starts walking it too, at {fmtDist(settings.paceMPerDay)} a day.</p>
          </>
        )}
      </div>

      <button className={`slab ${st.caught ? 'urgent' : ''}`} onClick={p.onWalk}>
        <span>{p.demo ? 'Start a walk (simulated)' : st.caught ? 'Walk 1 km to lose it' : 'Start a walk'}</span>
        <span aria-hidden="true">→</span>
      </button>

      {hasWalks && (
        <>
          <Heartbeat bpm={bpm} level={level} calm={settings.calm} sound={settings.sound} tier={p.tier} echo={p.echo} motionOff={p.motionOff} label={`Proximity ${Math.round(level * 100)} percent`} />
          {p.itPoint && !p.itPoint.offMap && <div className="cmdrow" role="group" aria-label="Map view">
            <button className="cmd" onClick={() => p.onFocus('it')}><span className="sq it" aria-hidden="true" />Find it</button>
            <button className="cmd" onClick={() => p.onFocus('you')}><span className="sq you" aria-hidden="true" />Me</button>
            <button className="cmd" onClick={() => p.onFocus('all')}>All walks</button>
            {settings.glimpses && !settings.calm && !st.caught && p.itPoint && !p.itPoint.offMap && (
              <button className="cmd" onClick={p.onGlimpse}><span className="rec-dot" aria-hidden="true" />Last seen</button>
            )}
          </div>}
        </>
      )}


      <div className="cells">
        <div className="cell">
          <p className="lab">Today</p>
          <p className="num">{fmtInt(p.today.steps)}</p>
          <div className="bar" role="progressbar" aria-valuenow={Math.round(goalPct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Daily goal">
            <span style={{ width: `${goalPct * 100}%` }} />
          </div>
          <p className="sub">of {fmtInt(settings.goalSteps)} steps</p>
        </div>
        <div className="cell">
          <p className="lab">Safe day</p>
          {hasWalks && need > 0 ? (
            <>
              <p className="num">+{fmtDist(need)}</p>
              <p className="sub">{fmtInt(needSteps)} more steps buys a full day ahead</p>
            </>
          ) : hasWalks ? (
            <>
              <p className="num">Safe</p>
              <p className="sub">{safeFor(whenPhrase(now + st.eta, now))}</p>
            </>
          ) : (
            <>
              <p className="num">—</p>
              <p className="sub">starts after your first walk</p>
            </>
          )}
        </div>
        <div className="cell">
          <p className="lab">Streak</p>
          <p className="num">{p.streak} <span className="unit">{p.streak === 1 ? 'day' : 'days'}</span></p>
          <p className="sub">at or over your goal</p>
        </div>
        <div className="cell">
          <p className="lab">Rest days banked</p>
          <p className="num">{p.bank}</p>
          {p.bank > 0 ? (
            <>
              <button className="link" onClick={p.onRest}>Spend one. It waits 24 h</button>
              <p className="sub">Works before It reaches you.</p>
            </>
          ) : (
            <p className="sub">earn one with {fmtInt(settings.goalSteps * 1.5)} steps in a day</p>
          )}
        </div>
      </div>

      {hasWalks && (
        <button className="rowbtn" onClick={p.onTape}>
          <span>
            <strong>Watch this week's tape</strong>
            <small>The chase so far, replayed on your streets</small>
          </span>
          <span aria-hidden="true">→</span>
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

/** "until tomorrow afternoon", or "for 45 days" when the phrase is a duration. */
function safeFor(when: string): string {
  return when.startsWith('in ') ? `for ${when.slice(3)}` : `until ${when}`;
}
