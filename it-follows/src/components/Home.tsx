import type { FollowerState, Trail, TrailPoint } from '../lib/follower';
import { SHAKE_OFF_M } from '../lib/follower';
import type { RibbonRow } from '../lib/ribbon';
import { whenPhrase } from '../lib/stats';
import { walkRef } from '../lib/copy';
import { Ribbon, fmtShort } from './Ribbon';

interface Props {
  st: FollowerState;
  trail: Trail;
  rows: RibbonRow[];
  itPoint: TrailPoint | null;
  street: string | null;
  now: number;
  pace: number;
  calm: boolean;
  alert: React.ReactNode;
}

/** The lead as the hero: "580 m", "3.5 km". Under a kilometre it counts every metre, so you can watch It close in. */
export function bigLead(m: number): { n: string; u: string } {
  if (m < 1000) return { n: String(Math.max(0, Math.floor(m))), u: 'm' };
  return { n: (m / 1000).toFixed(m < 100_000 ? 1 : 0), u: 'km' };
}

export function Home({ st, trail, rows, itPoint, street, now, pace, calm, alert }: Props) {
  const hasWalks = trail.walks.length > 0;
  if (!hasWalks) return <FirstRun pace={pace} />;

  const big = bigLead(st.caught ? 0 : st.lead);
  const w = itPoint ? trail.walks[itPoint.walkIndex] : undefined;
  const onWalk = w && !itPoint?.offMap ? walkRef(w.start, now) : null;

  let line: React.ReactNode;
  if (st.caught) {
    line = (
      <>
        It caught {calm ? 'up with you' : 'you'}{street ? <> on <strong>{street}</strong></> : ''}, where you stopped.{' '}
        <strong>Walk {fmtShort(SHAKE_OFF_M)} in one go to lose it.</strong>
      </>
    );
  } else if (st.stalledUntil) {
    line = (
      <>
        {st.stallReason === 'rest-day' ? 'Rest day. It waits' : 'It lost your trail. It stands still'} until{' '}
        <strong>{new Date(st.stalledUntil).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</strong>.
      </>
    );
  } else {
    const itRow = rows.find((r) => r.kind === 'walk' && r.hasIt);
    const itWalk = itRow && itRow.kind === 'walk' ? trail.walks[itRow.walkIndex] : undefined;
    const where = itPoint?.offMap || (!itPoint && itWalk && itWalk.points.length < 2) ? (
      <>It is on steps you logged without a route.</>
    ) : !onWalk ? (
      <>It is on your trail.</>
    ) : (
      <>
        It is {street ? <>on <strong>{street}</strong>, </> : ''}on {onWalk}.
      </>
    );
    const need = Math.max(0, pace - st.lead);
    line = (
      <>
        {where}{' '}
        {need > 0 ? (
          <>It reaches you <strong>{whenPhrase(now + st.eta, now)}</strong> if you rest.</>
        ) : (
          <>You are more than a day ahead. <strong>Walk today and the gap grows.</strong></>
        )}
      </>
    );
  }

  return (
    <section className="home" aria-labelledby="lead-title">
      {alert}
      <div className={`hero ${st.caught ? 'caught' : ''}`}>
        {st.caught ? (
          <h1 id="lead-title" className="big caught-title d">{calm ? 'It caught up.' : 'It is here.'}</h1>
        ) : (
          <h1 id="lead-title" className="big" aria-label={`${fmtShort(st.lead)} ahead of it`}>
            <b className="d num" aria-hidden="true">{big.n}</b>
            <span aria-hidden="true">{big.u} ahead of it</span>
          </h1>
        )}
        <p className="line">{line}</p>
      </div>
      <Ribbon trail={trail} rows={rows} street={street} now={now} caught={st.caught} />
    </section>
  );
}

function FirstRun({ pace }: { pace: number }) {
  return (
    <section className="home first" aria-labelledby="first-title">
      <div className="hero">
        <h1 id="first-title" className="d headline">Stay ahead of it.</h1>
        <p className="line">
          It walks every route you walk, {fmtShort(pace)} a day. <strong>Walk, and the gap grows.</strong>
        </p>
      </div>
      <ol className="ribbon" aria-hidden="true">
        <li className="row walk preview">
          <span className="g">
            <svg className="glyph" viewBox="0 0 32 32" width="32" height="32"><path d="M5 25 C9 17 13 21 16 14 S24 9 27 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 4" /></svg>
          </span>
          <span className="row-t">
            <b>Your first walk</b>
            <small>It starts where you start</small>
          </span>
          <span className="km">0 m</span>
          <span className="bar">
            <span className="yours" style={{ left: '0%' }} />
            <span className="it" style={{ left: '0%' }} />
            <span className="you" />
          </span>
        </li>
      </ol>
    </section>
  );
}
