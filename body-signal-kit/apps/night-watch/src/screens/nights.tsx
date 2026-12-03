import { useMemo } from 'preact/hooks';
import type { Tape } from '../app';
import { NightTimeline } from '../components/timeline';
import { useNights } from '../night/nights';
import { duration, fmtSnore, moments, nightOf, span } from '../tape';
import { Icon, Link, plural, TopBar } from '../ui';

export function NightsScreen() {
  const nights = useNights();
  return (
    <main class="screen nights">
      <TopBar back={{ name: 'home' }} title="Your nights" right={<Link to={{ name: 'setup' }} class="btn btn--small btn--primary" label="Record tonight"><Icon name="moon" size={18} /><span>Record tonight</span></Link>} />
      <h1 class="sr-only">Your nights</h1>
      {nights === null && <p class="muted loading">Loading…</p>}
      {nights?.length === 0 && (
        <div class="center-card">
          <span class="card__i"><Icon name="moon" /></span>
          <h2 class="title">No nights yet</h2>
          <p class="lede">Your first night shows up here in the morning.</p>
          <div class="hero__actions">
            <Link to={{ name: 'setup' }} class="btn btn--primary">Start tonight's recording</Link>
            <Link to={{ name: 'night', id: 'sample' }} class="textlink">See a recorded night <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      )}
      {!!nights?.length && <ul class="nightlist">{nights.map((t) => <NightRow key={t.id} tape={t} />)}</ul>}
      {!!nights?.length && <p class="muted small center">Nights and clips are kept only on this phone.</p>}
    </main>
  );
}

function NightRow({ tape }: { tape: Tape }) {
  const s = tape.summary;
  const list = useMemo(() => moments(s), [s]);
  return (
    <li>
      <Link to={{ name: 'night', id: tape.id }} class="nightrow" label={`${nightOf(s)}, ${duration(s.duration)}, ${plural(s.pauses, 'possible breathing pause', 'possible breathing pauses')}`}>
        <span class="nightrow__top">
          <b>{nightOf(s)}</b>
          <span class="mono muted">{span(s)}</span>
        </span>
        <NightTimeline s={s} list={list} height={40} labels={false} />
        <span class="nightrow__stats">
          <span>{duration(s.duration)}</span>
          <span>{fmtSnore(s)}</span>
          <span class={s.pauses ? 'amber' : ''}>{plural(s.pauses, 'possible pause', 'possible pauses')}</span>
          {s.recovered && <span class="muted">stopped early</span>}
        </span>
      </Link>
    </li>
  );
}
