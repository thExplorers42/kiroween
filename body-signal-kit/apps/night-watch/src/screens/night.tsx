import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Tape } from '../app';
import { COPY } from '../copy';
import { NightTimeline } from '../components/timeline';
import { ClipPanel, TapeLog, WeekStrip } from '../components/tape';
import { deleteNight, loadNight, useNights, useStore } from '../night/nights';
import { missedNote } from '../night/recovery';
import { at, duration, headline, leadMoment, moments, nightOf, span, type Moment } from '../tape';
import { fmtDur } from '../draw/nightDraw';
import { announce, Icon, Link, navigate, TopBar } from '../ui';

/** Loads a night by id (or the example night). undefined while loading, null when not found. */
export function useNight(id: string): Tape | null | undefined {
  const [tape, setTape] = useState<Tape | null | undefined>(undefined);
  useEffect(() => { let alive = true; setTape(undefined); void loadNight(id).then((t) => alive && setTape(t)); return () => { alive = false; }; }, [id]);
  return tape;
}

export function NightScreen({ id }: { id: string }) {
  const tape = useNight(id);
  if (tape === undefined) return <main class="screen"><TopBar back={{ name: 'home' }} /><p class="muted loading">Loading the night…</p></main>;
  if (tape === null) return <Missing />;
  return <Morning key={tape.id} tape={tape} />;
}

function Missing() {
  return (
    <main class="screen">
      <TopBar back={{ name: 'home' }} />
      <div class="center-card">
        <h1 class="title">This night isn't on this phone</h1>
        <p class="lede">Nights are kept only on the phone that recorded them. It may have been deleted.</p>
        <div class="hero__actions">
          <Link to={{ name: 'nights' }} class="btn btn--primary">See my nights</Link>
          <Link to={{ name: 'home' }} class="btn">Back to start</Link>
        </div>
      </div>
    </main>
  );
}

function Morning({ tape }: { tape: Tape }) {
  const s = tape.summary;
  const store = useStore();
  const list = useMemo(() => moments(s), [s]);
  const [sel, setSel] = useState<Moment | null>(() => leadMoment(list) ?? list[0] ?? null);
  const [cmd, setCmd] = useState({ n: 0, play: false });
  const [playing, setPlaying] = useState(false);
  const h = headline(s);
  const isSample = !!s.sample;
  const summaryRoute = { name: 'summary', id: isSample ? 'sample' : tape.id } as const;
  const missed = missedNote(s.gaps ?? []);

  const select = (m: Moment) => { setSel(m); if (playing) setCmd((c) => ({ n: c.n + 1, play: false })); };
  const play = (m: Moment) => {
    if (sel?.id === m.id && playing) { setCmd((c) => ({ n: c.n + 1, play: false })); return; }
    setSel(m); setCmd((c) => ({ n: c.n + 1, play: true }));
  };

  return (
    <main class="screen morning">
      <TopBar back={isSample ? { name: 'home' } : { name: 'nights' }} backLabel={isSample ? 'Home' : 'Nights'}
        title={<span class="mono">{nightOf(s, 'short')} · {span(s)}</span>}
        right={<Link to={summaryRoute} class="btn btn--small btn--paper" label="Doctor summary"><Icon name="doc" size={18} /><span>Doctor summary</span></Link>} />

      {isSample && (
        <div class="banner banner--soft">
          <p>This is an example night.</p>
          <Link to={{ name: 'setup' }} class="textlink">Record your own tonight <span aria-hidden="true">→</span></Link>
        </div>
      )}

      <header class="morning__head">
        <p class="eyebrow">{isSample ? 'Example night' : `Night of ${nightOf(s)}`}</p>
        <h1 class="title title--big">{h.lead} <span class={s.pauses ? 'amber' : ''}>{h.pauses}</span>{h.tail}</h1>
        {(s.recovered || missed) && (
          <p class="muted small">
            {s.recovered ? 'The recording stopped when the page closed; everything up to then is here. ' : ''}
            {missed ? `${duration(missed.total)} was not recorded while the screen was off (shown hatched).` : ''}
          </p>
        )}
      </header>

      <section class="card card--flush" aria-label="The whole night">
        <NightTimeline s={s} list={list} selected={sel} onSelect={select} height={120} />
        <p class="legend">
          {list.some((m) => m.kind === 'snoring') && <><span class="key key--snore" />Snoring </>}
          {list.some((m) => m.kind === 'pause') && <><span class="key key--pause" />Possible breathing pause </>}
          {(s.gaps ?? []).some((g) => g.dur >= 30) && <><span class="key key--gap" />Not recorded</>}
          {!list.some((m) => m.kind !== 'sound') && 'The sound of the whole recording.'}
        </p>
      </section>

      <div class="morning__grid">
        <section class="morning__clip" aria-labelledby="clip-h">
          {sel ? <>
            <p class={`clip__time mono ${sel.kind === 'pause' ? 'amber' : ''}`}>{at(s, sel.start)}</p>
            <h2 id="clip-h" class="title">{sel.kind === 'pause' ? COPY.pauseTitle(Math.round(sel.duration)) : sel.kind === 'snoring' ? `Snoring for ${fmtDur(sel.duration)}, ${sel.count} snores.` : 'A movement or a noise.'}</h2>
          </> : <h2 id="clip-h" class="title">{s.duration < 120 ? 'A short recording' : 'A quiet night'}</h2>}
          {sel ? (
            <ClipPanel tape={tape} moment={sel} store={store} cmd={cmd} onPlaying={setPlaying} />
          ) : (
            <p class="muted">{s.duration < 120 ? 'Nothing stood out in this short recording. Try a whole night: start before you fall asleep and stop when you wake.' : 'No snoring or long quiet stretches stood out on this night.'}</p>
          )}
        </section>

        <aside class="morning__side">
          <Link to={summaryRoute} class="doccard">
            <span class="doccard__sheet" aria-hidden="true"><i /><i /><i /><i /></span>
            <span class="doccard__txt"><b>{COPY.doctorTitle}</b><span>{COPY.doctorBody}</span></span>
            <span class="doccard__go">Open the summary <Icon name="arrow" size={18} /></span>
          </Link>

          <section aria-labelledby="moments-h">
            <div class="sec-head"><h2 id="moments-h" class="eyebrow">Moments</h2><span class="muted small">{isSample ? '' : 'Clips saved on this phone'}</span></div>
            {list.length ? <TapeLog s={s} list={list} selected={sel?.id ?? null} playing={playing} onPlay={play} onSelect={select} />
              : <p class="muted">Nothing to play back from this night.</p>}
          </section>

          <Week tape={tape} />
        </aside>
      </div>

      {!isSample && <DeleteNight id={tape.id} />}
    </main>
  );
}

function Week({ tape }: { tape: Tape }) {
  const nights = useNights();
  const [hist, setHist] = useState<{ label: string; pauses: number; current?: boolean }[] | null>(null);
  useEffect(() => {
    if (tape.summary.sample) {
      void import('../sample/sample').then((m) => setHist(m.sampleNight().history.map((n, i, a) => ({ label: new Date(tape.summary.clockStart - (a.length - 1 - i) * 864e5).toLocaleDateString(undefined, { weekday: 'short' }), pauses: n.pauses, current: i === a.length - 1 }))));
    } else if (nights) {
      const recent = nights.filter((n) => n.startedAt <= tape.startedAt).slice(0, 7).reverse();
      setHist(recent.map((n) => ({ label: new Date(n.summary.clockStart - (new Date(n.summary.clockStart).getHours() < 12 ? 864e5 : 0)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }), pauses: n.summary.pauses, current: n.id === tape.id })));
    }
  }, [nights, tape]);
  if (!hist || hist.length < 2) return null;
  return (
    <section aria-labelledby="week-h">
      <div class="sec-head"><h2 id="week-h" class="eyebrow">Recent nights</h2><span class="muted small">possible pauses per night</span></div>
      <WeekStrip nights={hist} />
    </section>
  );
}

function DeleteNight({ id }: { id: string }) {
  const [ask, setAsk] = useState(false);
  return (
    <div class="danger">
      {!ask ? <button type="button" class="btn btn--ghost" onClick={() => setAsk(true)}><Icon name="trash" size={18} />Delete this night</button> : (
        <div class="confirm" role="group" aria-labelledby="del-q">
          <p id="del-q"><b>Delete this night and its clips?</b> This can't be undone.</p>
          <div class="confirm__row">
            <button type="button" class="btn btn--danger" onClick={() => { void deleteNight(id).then(() => { announce('Night deleted.'); navigate({ name: 'nights' }, { replace: true }); }); }}>Delete</button>
            <button type="button" class="btn" onClick={() => setAsk(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

