import { useMemo, useState } from 'preact/hooks';
import type { Tape } from '../app';
import { COPY } from '../copy';
import { HourBars, NightChart, type Row } from '../components/chart';
import { loadScreening, saveScreening, type Screening } from '../screening';
import { doctorSummary } from '../summary/doctor';
import { Icon, Link, TopBar, useWidth } from '../ui';
import { useNight } from './night';

export function SummaryScreen({ id }: { id: string }) {
  const tape = useNight(id);
  const nightRoute = { name: 'night', id } as const;
  if (tape === undefined) return <main class="screen"><TopBar back={nightRoute} /><p class="muted loading">Loading…</p></main>;
  if (tape === null) {
    return (
      <main class="screen">
        <TopBar back={{ name: 'home' }} />
        <div class="center-card">
          <h1 class="title">This night isn't on this phone</h1>
          <div class="hero__actions"><Link to={{ name: 'nights' }} class="btn btn--primary">See my nights</Link></div>
        </div>
      </main>
    );
  }
  return <Summary tape={tape} />;
}

const ROWS: Row[] = [
  { name: 'Sound', kind: 'level', h: 64 },
  { name: 'Snoring', kind: 'snores', h: 22 },
  { name: 'Pauses', kind: 'pauses', h: 28 },
];

function Summary({ tape }: { tape: Tape }) {
  const s = tape.summary;
  const d = useMemo(() => doctorSummary(s), [s]);
  const [scr, setScr] = useState<Screening>(loadScreening);
  const update = (next: Screening) => { setScr(next); saveScreening(next); };
  const toggle = (sign: string) => update({ ...scr, signs: scr.signs.includes(sign) ? scr.signs.filter((x) => x !== sign) : [...scr.signs, sign] });
  const [chartRef, CW] = useWidth<HTMLDivElement>();
  const [barsRef, BW] = useWidth<HTMLDivElement>();
  const lab = CW < 480 ? 64 : 84;
  const id = s.sample ? 'sample' : tape.id;

  return (
    <main class="screen summary">
      <TopBar back={{ name: 'night', id }} backLabel="The night" title="Doctor summary"
        right={<button type="button" class="btn btn--small btn--primary" aria-label="Print" onClick={() => print()}><Icon name="print" size={18} /><span>Print</span></button>} />

      <div class="summary__grid">
        <article class="sheet" aria-label="Doctor summary">
          <header class="sheet__head">
            <div>
              <p class="sheet__kicker">Night Watch · overnight sound recording</p>
              <h1 class="sheet__title">Snoring and possible breathing pauses</h1>
            </div>
            <p class="sheet__night">{s.sample ? 'Example night' : 'Night of'}<br /><b>{d.nightOf}</b></p>
          </header>

          <dl class="sheet__id">
            <div class="blank"><dt>Name</dt><dd /></div>
            <div class="blank"><dt>Date of birth</dt><dd /></div>
          </dl>

          <dl class="facts">
            <div><dt>Recorded</dt><dd>{d.start}–{d.end}</dd><dd class="facts__s">{d.duration}</dd></div>
            <div><dt>Snoring</dt><dd>{d.snoring.minutes} min</dd><dd class="facts__s">{d.snoring.percent}% of the night</dd></div>
            <div class="facts--pen"><dt>Possible breathing pauses</dt><dd>{d.pauses.count}</dd><dd class="facts__s">{d.pauses.perHour !== null ? `${d.pauses.perHour} per hour` : d.pauses.count ? 'under 2 h recorded' : '–'}</dd></div>
            <div class="facts--pen"><dt>Longest pause</dt><dd>{d.pauses.longest ? `${d.pauses.longest.seconds} s` : '–'}</dd><dd class="facts__s">{d.pauses.longest ? `at ${d.pauses.longest.at}` : 'none flagged'}</dd></div>
          </dl>

          <section class="sheet__sec" aria-labelledby="sh-short">
            <h2 id="sh-short">In short</h2>
            <ul class="sheet__lines">{d.lines.map((l) => <li key={l}>{l}</li>)}</ul>
          </section>

          <section class="sheet__sec" aria-labelledby="sh-night">
            <h2 id="sh-night">The night</h2>
            <div ref={chartRef} class="sheet__chart screen-only">{CW > 0 && <NightChart s={s} width={CW} rows={ROWS} circle={d.pauses.count ? 3 : 0} lab={lab} />}</div>
            <div class="sheet__chart print-only"><NightChart s={s} width={700} rows={ROWS} circle={d.pauses.count ? 3 : 0} lab={72} /></div>
            <p class="sheet__note">Sound: loudness above the room. Snoring: each snore as a tick. Pen marks: possible breathing pauses, with their length.</p>
          </section>

          <div class="sheet__cols">
            <section class="sheet__sec" aria-labelledby="sh-hours">
              <h2 id="sh-hours">Snoring by hour</h2>
              <div ref={barsRef} class="screen-only">{BW > 0 && <HourBars s={s} width={BW} />}</div>
              <div class="print-only"><HourBars s={s} width={380} /></div>
              <p class="sheet__note">Bars: minutes with snoring in each clock hour. Blue: possible pauses in that hour.</p>
            </section>
            <section class="sheet__sec" aria-labelledby="sh-pauses">
              <h2 id="sh-pauses">Possible breathing pauses</h2>
              {d.pauses.rows.length === 0 ? <p>None flagged on this night.</p> : (
                <table class="sheet__table">
                  <thead><tr><th scope="col">#</th><th scope="col">Time</th><th scope="col">Quiet for</th><th scope="col">Clip</th></tr></thead>
                  <tbody>{d.pauses.rows.map((r) => <tr key={r.n}><td>{r.n}</td><td class="mono">{r.at}</td><td class="mono">{r.seconds} s</td><td>{r.clip ? 'on phone' : '–'}</td></tr>)}</tbody>
                </table>
              )}
              {d.pauses.more > 0 && <p class="sheet__note">and {d.pauses.more} more, listed on the phone.</p>}
            </section>
          </div>

          <section class="sheet__sec" aria-labelledby="sh-signs">
            <h2 id="sh-signs">Reported by the patient</h2>
            <ul class="sheet__signs">
              {COPY.signs.map((x) => <li key={x.id}><span aria-hidden="true">{scr.signs.includes(x.id) ? '☒' : '☐'}</span> <span class="sr-only">{scr.signs.includes(x.id) ? 'Yes: ' : 'Not ticked: '}</span>{x.text}</li>)}
              <li><span aria-hidden="true">{scr.stopBang !== null ? '☒' : '☐'}</span> {COPY.stopBang.name} score: <b class="mono">{scr.stopBang !== null ? `${scr.stopBang} / 8` : '___ / 8'}</b></li>
            </ul>
          </section>

          <footer class="sheet__foot">
            <p>Recorded with a phone microphone by the bed and analysed on the phone. Each pause above has a short clip on the phone to play.</p>
            {scr.stopBang !== null && <p>{COPY.stopBang.credit}</p>}
            <p class="mono">Printed {new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
          </footer>
        </article>

        <aside class="summary__side no-print">
          <div class="card">
            <h2 class="h3">Take it to your appointment</h2>
            <p class="muted">Print this page or save it as a PDF to send ahead. Bring the phone too, so you can play the clips.</p>
            <button type="button" class="btn btn--primary btn--big" onClick={() => print()}><Icon name="print" />Print or save as PDF</button>
          </div>
          <div class="card">
            <h2 class="h3">Add what you've noticed</h2>
            <p class="muted small">Ticks appear on the page. They stay on this phone.</p>
            <ul class="checks">
              {COPY.signs.map((x) => (
                <li key={x.id}><label><input type="checkbox" checked={scr.signs.includes(x.id)} onChange={() => toggle(x.id)} /><span>{x.text}</span></label></li>
              ))}
            </ul>
            <h3 class="h4">{COPY.stopBang.name} score</h3>
            <p class="muted small">{COPY.stopBang.blurb}</p>
            <div class="sb">
              <a class="btn" href={COPY.stopBang.url} target="_blank" rel="noreferrer">Take it at stopbang.ca <span aria-hidden="true">↗</span></a>
              <label class="field"><span class="sr-only">My STOP-Bang score, 0 to 8</span>
                <select value={scr.stopBang ?? ''} onChange={(e) => { const v = (e.target as HTMLSelectElement).value; update({ ...scr, stopBang: v === '' ? null : Number(v) }); }}>
                  <option value="">My score…</option>
                  {Array.from({ length: 9 }, (_, i) => <option key={i} value={i}>{i} of 8</option>)}
                </select>
              </label>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
