import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Tape } from '../app';
import { COPY } from '../copy';
import { MorningShot, NightTimeline } from '../components/timeline';
import { useNights, takeRecovered, peekRecovered } from '../night/nights';
import { activeRecording } from '../night/session';
import type { SampleNight } from '../sample/sample';
import { counter, duration, headline, moments, nightOf, span } from '../tape';
import { Icon, Link, navigate, TopBar, useClock } from '../ui';

function useSample(): SampleNight | null {
  const [s, setS] = useState<SampleNight | null>(null);
  useEffect(() => { void import('../sample/sample').then((m) => setS(m.sampleNight())); }, []);
  return s;
}

export function Home() {
  const nights = useNights();
  const sample = useSample();
  const [recovered, setRecovered] = useState<Tape[]>([]);
  useEffect(() => { if (peekRecovered().length) setRecovered(takeRecovered()); }, [nights]);
  const rec = activeRecording();
  const last = nights?.[0] ?? null;
  const returning = !!last;

  return (
    <main class="screen home">
      <TopBar right={<>
        {returning && <Link to={{ name: 'nights' }} class="toplink">Nights</Link>}
        <Link to={{ name: 'about' }} class="toplink">About</Link>
      </>} />

      {rec && <LiveBanner />}
      {recovered.map((t) => (
        <div key={t.id} class="banner" role="status">
          <Icon name="alert" />
          <p><b>The recording stopped at {span(t.summary).split('–')[1]}</b> when the page closed. {duration(t.summary.duration)} was saved.</p>
          <Link to={{ name: 'night', id: t.id }} class="btn btn--small">See the night</Link>
        </div>
      ))}

      <section class="hero">
        <div class="hero__copy">
          <h1 class="display">{returning ? 'Ready for tonight?' : COPY.headline}</h1>
          <p class="lede">{returning ? 'Plug in, put the phone face down by the bed, and start.' : COPY.lede}</p>
          <div class="hero__actions">
            {rec
              ? <Link to={{ name: 'recording' }} class="btn btn--primary btn--big"><span class="recdot" aria-hidden="true" />Back to the recording</Link>
              : <Link to={{ name: 'setup' }} class="btn btn--primary btn--big"><Icon name="moon" />Start tonight's recording</Link>}
            {!returning && <Link to={{ name: 'night', id: 'sample' }} class="textlink">See a recorded night <span aria-hidden="true">→</span></Link>}
          </div>
          <p class="hero__note"><Icon name="lock" size={18} />{COPY.privacy}</p>
        </div>
        <div class="hero__shot">
          {returning && last
            ? <LastNight tape={last} />
            : sample ? <MorningShot sample={sample} onOpen={() => navigate({ name: 'night', id: 'sample' })} /> : <div class="shot shot--loading" aria-hidden="true" />}
        </div>
      </section>

      <section class="how" aria-labelledby="how-h">
        <h2 id="how-h" class="eyebrow">How it works</h2>
        <ol class="how__list">
          <li><span class="how__n">1</span><div><b>Tonight</b><p>Plug the phone in and lay it face down by your bed.</p></div></li>
          <li><span class="how__n">2</span><div><b>While you sleep</b><p>It listens for snoring and long quiet stretches, and keeps a short clip of each.</p></div></li>
          <li><span class="how__n">3</span><div><b>In the morning</b><p>See the whole night, play the moments, and print a page for your doctor.</p></div></li>
        </ol>
        {returning && <p class="how__more"><Link to={{ name: 'night', id: 'sample' }} class="textlink">See an example night <span aria-hidden="true">→</span></Link></p>}
      </section>
    </main>
  );
}

function LastNight({ tape }: { tape: Tape }) {
  const s = tape.summary;
  const list = useMemo(() => moments(s), [s]);
  const h = headline(s);
  return (
    <Link to={{ name: 'night', id: tape.id }} class="shot shot--link" label={`Last night, ${nightOf(s)}. ${h.lead} ${h.pauses}${h.tail} Open it.`}>
      <div class="shot__head">
        <span class="shot__k"><span class="sun" aria-hidden="true" />Last night</span>
        <span class="shot__t mono">{nightOf(s, 'short')} · {span(s)}</span>
      </div>
      <p class="shot__h">{h.lead} <span class={s.pauses ? 'amber' : ''}>{h.pauses}</span>{h.tail}</p>
      <NightTimeline s={s} list={list} height={72} />
      <span class="shot__open">Open the night <Icon name="arrow" size={18} /></span>
    </Link>
  );
}

function LiveBanner() {
  const rec = activeRecording();
  useClock(1000);
  if (!rec) return null;
  return (
    <Link to={{ name: 'recording' }} class="banner banner--live">
      <span class="recdot" aria-hidden="true" />
      <p><b>Recording</b> <span class="mono">{counter(rec.snap.nightT)}</span></p>
      <span class="banner__go">Return <Icon name="arrow" size={18} /></span>
    </Link>
  );
}
