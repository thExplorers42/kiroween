import { useEffect, useRef } from 'preact/hooks';
import type { StoredSession } from '@bsk/engine';
import type { HeartSummary, ReadingQuality, SeriesPoint } from './app';
import { drawSessionChart, type ChartColors } from './chart';
import type { Ritual } from './log';
import { Brand, IconCamera, Says, tonight, when } from './ui';

function colors(el: Element): ChartColors {
  const css = getComputedStyle(el);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return { ink: v('--ink'), muted: v('--muted'), rule: v('--rule'), you: v('--pen-you'), youSoft: v('--you-soft'), other: v('--pen-other'), card: v('--card'), heart: v('--heart'), font: v('--sans') };
}

/** The session chart in a canvas that redraws when the data or the size changes. */
export function SessionChart({ series, live = false, happy = false, startedAt }: { series: SeriesPoint[]; live?: boolean; happy?: boolean; startedAt?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const data = useRef({ series, live, happy });
  data.current = { series, live, happy };
  const draw = () => { const c = ref.current; if (c) drawSessionChart(c, data.current.series, colors(c), { live: data.current.live, happy: data.current.happy }); };
  useEffect(() => {
    const ro = new ResizeObserver(draw);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  useEffect(draw, [series, happy]);
  const last = [...series].reverse().find((p) => p.you !== null)?.you;
  return (
    <>
      <div class="chart-card__head">
        <h2>{tonight(startedAt)}, beat by beat</h2>
        <span class="chart-key" aria-hidden="true"><i class="sw sw--you" />you <i class="sw sw--other" />the other heart</span>
      </div>
      <canvas ref={ref} class="chart" role="img"
        aria-label={`Your pulse over the session with its error band${last ? `, now ${last} bpm` : ''}, and the other heart's tempo stepping down to meet it. Stretches with no reading are shaded.`} />
    </>
  );
}

export function RitualCard({ r, compact = false, next = null, line }: { r: Ritual; compact?: boolean; next?: string | null; line?: string | null }) {
  const shown = line === undefined ? r.line : line;
  return (
    <section class={`card ritual ${compact ? 'ritual--compact' : ''}`} aria-label="Your week">
      <div class="ritual__text">
        <b>{r.headline}</b>
        {shown && <span>{shown}</span>}
      </div>
      <ol class="week" aria-label={`${r.daysThisWeek} of the last 7 days`}>
        {r.week.map((d) => (
          <li key={d.key} class={`${d.done ? 'done' : ''} ${d.today ? 'today' : ''}`}><i aria-hidden="true" /><span aria-hidden="true">{d.letter}</span><span class="sr-only">{d.done ? 'session' : 'no session'}</span></li>
        ))}
      </ol>
      {next && <p class="ritual__next">{next}</p>}
    </section>
  );
}

const qualityWord = (q: ReadingQuality | undefined) => (q === 'good' ? 'good reading' : q === 'fair' ? 'fair reading' : 'unclear');

export function Result(p: { session: StoredSession<HeartSummary>; ritual: Ritual | null; onAgain(): void; onCamera(): void; onHome(): void; onHistory(): void }) {
  const s = p.session.summary;
  const breathe = s.kind === 'breathe';
  const { before, after } = s;
  const both = before !== null && after !== null;
  const change = both ? after - before : null;
  const pStart = s.phantomStart ?? null, pEnd = s.phantomEnd ?? null;
  const slowed = pStart !== null && pEnd !== null && pEnd < pStart ? `slowed from ${pStart} to ${pEnd} with you.` : pEnd !== null ? `stayed at ${pEnd}.` : '';
  const secs = s.breathingS ?? 0;
  const span = secs < 60 ? `${secs} seconds` : secs < 90 ? 'One minute' : `${Math.round(secs / 60)} minutes`;

  let bubble = 'Same time tomorrow?';
  if (!breathe && change !== null && change < 0) bubble = 'We did it. Same time tomorrow?';
  if (s.ended) bubble = 'Short ones count too.';

  return (
    <main class="screen result" data-screen="result">
      <header class="top">
        <Brand />
        <button class="link" onClick={p.onHistory}>Past sessions</button>
      </header>
      <div class="result__grid">
        <div class="result__main">
          <Says size={64}>{bubble}</Says>
          {breathe ? (
            <>
              <h1 class="result__big result__big--text">{`${span} of slow breathing`}</h1>
              <p class="lede">{`${s.breaths ?? 0} ${s.breaths === 1 ? 'breath' : 'breaths'} paced, in for 4 and out for 6.`}{pStart !== null && pEnd !== null && pEnd < pStart ? ` The other heart eased its tempo from ${pStart} to ${pEnd} bpm.` : ''}</p>
              <div class="breath-dots" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} class={i < (s.breaths ?? 0) ? 'done' : ''} />)}</div>
              <div class="card nudge">
                <b>See your own pulse next time</b>
                <span>Rest a fingertip on the camera and watch your heart rate follow the other one.</span>
              </div>
              <div class="actions">
                <button class="btn btn-primary" onClick={p.onCamera}><IconCamera />Try with my camera</button>
                <button class="btn btn-soft" onClick={p.onHome}>Done</button>
              </div>
            </>
          ) : (
            <>
              {both ? (
                <h1 class="result__big"><span>{before}</span><span class="arrow" aria-label="to">→</span><span>{after}</span><small>bpm</small></h1>
              ) : before !== null ? (
                <h1 class="result__big"><span>{before}</span><small>bpm before</small></h1>
              ) : (
                <h1 class="result__big result__big--text">No clear reading</h1>
              )}
              <div class="chips">
                {change !== null && <span class="chip chip--strong">{change < 0 ? `${-change} bpm lower` : change > 0 ? `${change} bpm higher` : 'No change'}</span>}
                <span class={`chip chip--${s.beforeQuality === 'good' ? 'good' : s.beforeQuality === 'fair' ? 'fair' : 'wait'}`}><i />Before: {qualityWord(s.beforeQuality ?? (before !== null ? 'fair' : 'none'))}</span>
                {!s.ended && <span class={`chip chip--${s.afterQuality === 'good' ? 'good' : s.afterQuality === 'fair' ? 'fair' : 'wait'}`}><i />After: {qualityWord(s.afterQuality ?? (after !== null ? 'fair' : 'none'))}</span>}
              </div>
              <p class="lede">
                {s.ended ? `You stopped after ${s.breaths ?? 0} slow ${s.breaths === 1 ? 'breath' : 'breaths'}, so there is no after reading.`
                  : both ? (change! > 0 ? `Your pulse was ${before} before and ${after} after. Coffee, talking and posture all move it a little.` : `Your pulse was ${before} before and ${after} after.`)
                  : before !== null ? 'The last reading was not clear enough to trust, so there is no after number this time.'
                  : 'Your pulse was not clear enough to compare this time. A warm hand resting lightly on the camera helps.'}
                {' '}
                {s.timeInStep > 0 ? `In step with the other heart for ${s.timeInStep} s.` : ''}{slowed && ` The other heart ${slowed}`}
              </p>
              <div class="actions">
                <button class="btn btn-primary" onClick={p.onHome}>Done</button>
                <button class="btn btn-soft" onClick={p.onAgain}>Again</button>
              </div>
            </>
          )}
        </div>
        <div class="result__side">
          {!breathe && s.series && s.series.length > 1 && (
            <section class="card chart-card"><SessionChart series={s.series} startedAt={p.session.startedAt} /></section>
          )}
          {p.ritual && <RitualCard r={p.ritual} line={p.ritual.streak >= 2 ? `${p.ritual.streak} days in a row.` : null} next={pEnd !== null && !s.ended ? `Next time the other heart starts at ${pEnd} bpm, where you left it.` : null} />}
          <p class="saved">Saved on this device · {when(p.session.startedAt)}</p>
        </div>
      </div>
    </main>
  );
}
