/** @jsxImportSource preact */
import type { JSX } from 'preact';
import type { StoredSession } from '@bsk/engine';
import type { TapeSummary } from '../app';
import type { PauseEvent } from '../detector';
import { COPY } from '../copy';
import type { Screening } from '../screening';
import { clock, duration, nightOf } from '../tape';
import { hourlyBins } from './hourly';
import './report.css';

const MAX_ROWS = 20;
const PER_HOUR_MIN_SECONDS = 7200;
const BAR_W = 44;
const CHART_H = 120;
const TOP = 22;
const BOTTOM = 20;

function band(score: number): string {
  return score <= 2 ? 'low 0-2' : score <= 4 ? 'intermediate 3-4' : 'high 5-8';
}

function Chart({ s }: { s: TapeSummary }) {
  const bins = hourlyBins(s);
  // At least 8 slots wide, so a short night does not stretch into a few giant bars.
  const w = Math.max(bins.length, 8) * BAR_W;
  const total = bins.reduce((n, b) => n + b.snoreMinutes, 0);
  const pauses = bins.reduce((n, b) => n + b.pauses, 0);
  // Scale to the busiest hour, in steps of 15 minutes, with the scale printed on the axis.
  const yMax = Math.max(15, Math.ceil(Math.max(0, ...bins.map((b) => b.snoreMinutes)) / 15) * 15);
  const label = `Snoring minutes per clock hour, ${bins.length} hours. ${total} snoring minutes and ${pauses} possible breathing pauses in total.`;
  return (
    <div class="lab__chart">
      <svg role="img" aria-label={label} viewBox={`0 0 ${w} ${TOP + CHART_H + BOTTOM}`} width="100%" preserveAspectRatio="xMinYMid meet">
        <line x1="0" x2={w} y1={TOP + CHART_H} y2={TOP + CHART_H} stroke="#000" stroke-width="1.5" />
        <line x1="0" x2={w} y1={TOP} y2={TOP} stroke="#999" stroke-width="0.5" />
        <text x={w} y={TOP - 4} text-anchor="end" font-size="9" fill="#444" class="lab__mono">{yMax} min</text>
        <line x1="0" x2={w} y1={TOP + CHART_H / 2} y2={TOP + CHART_H / 2} stroke="#999" stroke-width="0.5" stroke-dasharray="2 3" />
        {bins.map((b, i) => {
          const h = (Math.min(b.snoreMinutes, yMax) / yMax) * CHART_H;
          const x = i * BAR_W;
          return (
            <g key={b.start}>
              <rect x={x + 8} y={TOP + CHART_H - h} width={BAR_W - 16} height={h} fill="#000" />
              {b.pauses > 0 && (
                <text x={x + BAR_W / 2} y={TOP + CHART_H - h - 4} text-anchor="middle" font-size="10" font-weight="700" fill="#000" class="lab__mono">
                  {b.pauses}
                </text>
              )}
              <text x={x + BAR_W / 2} y={TOP + CHART_H + 14} text-anchor="middle" font-size="9" fill="#444" class="lab__mono">
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>
      <p class="lab__small">Bars: minutes with 2 or more snores in each clock hour. Number above a bar: possible breathing pauses.</p>
      <table class="lab__sr">
        <caption>Snoring by hour</caption>
        <thead><tr><th>Hour</th><th>Snores</th><th>Snoring minutes</th><th>Possible breathing pauses</th></tr></thead>
        <tbody>
          {bins.map((b) => (
            <tr key={b.start}><td>{b.label}</td><td>{b.snores}</td><td>{b.snoreMinutes}</td><td>{b.pauses}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SleepLabReport(props: { tape: StoredSession<TapeSummary>; screening: Screening; generatedAt: number }): JSX.Element {
  const { tape, screening, generatedAt } = props;
  const s = tape.summary;
  const end = s.clockStart + s.duration * 1000;
  const pauses = s.entries
    .filter((e) => e.event.kind === 'pause')
    .sort((a, b) => a.event.start - b.event.start);
  const shown = pauses.slice(0, MAX_ROWS);
  const more = pauses.length - shown.length;
  const pct = s.duration > 0 ? Math.round(((s.snoreMinutes * 60) / s.duration) * 100) : 0;
  const showPerHour = s.duration >= PER_HOUR_MIN_SECONDS;
  const sb = screening.stopBang;
  const perHour = s.duration > 0 ? pauses.length / (s.duration / 3600) : 0;

  const signposting = (
    <section class="lab__sec lab__box" aria-labelledby="lab-doctor">
      <h2 id="lab-doctor">{COPY.signposting.title}</h2>
      <p><strong>{COPY.reportSignpost}</strong></p>
      <p>{COPY.signposting.body[3]}</p>
      <p class="lab__small">{COPY.signposting.source}</p>
    </section>
  );
  // Kit health-copy rule: at 5 or more possible pauses per hour of listening, the signposting block goes first.
  const signpostFirst = perHour >= 5;

  return (
    <article class="lab" aria-label="Sleep-lab style summary">
      <header class="lab__head">
        <div>
          <p class="lab__kicker">NIGHT WATCH · OVERNIGHT SOUND RECORDING · SUMMARY</p>
          <h1>Snoring and possible breathing pauses</h1>
        </div>
        <p class="lab__page lab__mono">Tape {tape.id.slice(-6)}<br />{tape.mode === 'demo' ? 'Sample' : 'Phone recording'}</p>
      </header>

      {signpostFirst && signposting}

      <dl class="lab__id">
        <div class="lab__blank"><dt>Name</dt><dd /></div>
        <div class="lab__blank"><dt>Date of birth</dt><dd /></div>
        <div><dt>Night of</dt><dd>{nightOf(s)}</dd></div>
        <div><dt>Recording start to end</dt><dd class="lab__mono">{clock(s.clockStart, false)} to {clock(end, false)}</dd></div>
        <div><dt>Duration</dt><dd class="lab__mono">{duration(s.duration)}</dd></div>
        <div><dt>Recording device</dt><dd>Phone microphone, on-device</dd></div>
      </dl>

      {tape.mode === 'demo' && (
        <p class="lab__sample">SAMPLE DATA: synthetic night generated in the browser, not a real recording</p>
      )}

      <section class="lab__sec" aria-labelledby="lab-summary">
        <h2 id="lab-summary">Summary</h2>
        <table class="lab__table lab__summary">
          <tbody>
            <tr><th scope="row">Snore events</th><td class="lab__mono">{s.snoreEvents}</td></tr>
            <tr><th scope="row">Snoring minutes</th><td class="lab__mono">{s.snoreMinutes} min ({pct}% of recording)</td></tr>
            <tr><th scope="row">Possible breathing pauses</th><td class="lab__mono">{pauses.length}</td></tr>
            {showPerHour && (
              <tr><th scope="row">Possible pauses per hour (not an AHI)</th><td class="lab__mono">{s.pausesPerHour}</td></tr>
            )}
            <tr><th scope="row">Longest silence</th><td class="lab__mono">{s.longestPause > 0 ? `${Math.round(s.longestPause)} s` : 'none'}</td></tr>
            <tr>
              <th scope="row">{COPY.stopBang.name}</th>
              <td class="lab__mono">{sb === null ? 'not taken' : `${sb} / 8 (${band(sb)}, self-reported)`}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <div class="lab__cols">
        <section class="lab__sec" aria-labelledby="lab-hours">
          <h2 id="lab-hours">Snoring by hour</h2>
          <Chart s={s} />
        </section>

        <section class="lab__sec" aria-labelledby="lab-pauses">
          <h2 id="lab-pauses">Possible breathing pauses</h2>
          {pauses.length === 0 ? (
            <p>No possible breathing pauses were flagged.</p>
          ) : (
            <>
              <table class="lab__table">
                <thead><tr><th scope="col">#</th><th scope="col">Clock time</th><th scope="col">Silence</th><th scope="col">Clip on phone</th></tr></thead>
                <tbody>
                  {shown.map((e, i) => (
                    <tr key={e.id}>
                      <td class="lab__mono">{i + 1}</td>
                      <td class="lab__mono">{clock(s.clockStart + e.event.start * 1000)}</td>
                      <td class="lab__mono">{Math.round((e.event as PauseEvent).duration)} s</td>
                      <td>{e.clipKey ? 'yes' : 'no'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {more > 0 && <p class="lab__small">and {more} more on the phone</p>}
            </>
          )}
        </section>
      </div>

      <section class="lab__sec" aria-labelledby="lab-signs">
        <h2 id="lab-signs">Self-reported signs</h2>
        <ul class="lab__signs">
          {COPY.signs.map((x) => (
            <li key={x.id}><span aria-hidden="true">{screening.signs.includes(x.id) ? '☒' : '☐'}</span> <span class="lab__sr">{screening.signs.includes(x.id) ? 'Yes: ' : 'No: '}</span>{x.text}</li>
          ))}
        </ul>
        <p class="lab__small">{COPY.signsNote}</p>
      </section>

      <section class="lab__sec lab__box" aria-labelledby="lab-limits">
        <h2 id="lab-limits" class="lab__boxh">This is not a sleep study.</h2>
        <p>{COPY.notStudy}</p>
        <p>{COPY.perHourNote}</p>
      </section>

      {!signpostFirst && signposting}

      <footer class="lab__foot">
        <p>{COPY.wellness} It cannot diagnose sleep apnea or any other condition. {COPY.stopBang.credit}</p>
        <p class="lab__mono">Generated {new Date(generatedAt).toLocaleString()}</p>
      </footer>
    </article>
  );
}
