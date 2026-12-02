import { useState } from 'react';
import type { Origin, Walk, Settings, Stall } from '../lib/types';
import { GpxImport } from './GpxImport';
import { agoPhrase, fmtDist, fmtDuration, plural, type DayStat } from '../lib/stats';

interface Props {
  walks: Walk[];
  week: DayStat[];
  settings: Settings;
  stalls: Stall[];
  origin?: Origin;
  now: number;
  streak: number;
  bank: number;
  catches: number;
  onShow: (index: number) => void;
  onDelete: (id: string) => void;
  onAddSteps: (steps: number, at: number) => void;
  onImportWalks: (walks: Walk[]) => void;
}

function Thumb({ w }: { w: Walk }) {
  if (w.points.length < 2) {
    return (
      <svg className="thumb" viewBox="0 0 48 48" aria-hidden="true">
        <text x="24" y="29" textAnchor="middle" className="thumb-hand">{w.points.length ? 'no route' : 'by hand'}</text>
      </svg>
    );
  }
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of w.points) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
  }
  const k = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  const sx = (x1 - x0) * k;
  const sy = y1 - y0;
  const s = 40 / Math.max(sx, sy, 1e-6);
  const ox = (48 - sx * s) / 2;
  const oy = (48 - sy * s) / 2;
  const step = Math.max(1, Math.floor(w.points.length / 120));
  const d = w.points
    .filter((_, i) => i % step === 0 || i === w.points.length - 1)
    .map((p, i) => `${i ? 'L' : 'M'}${(ox + (p[0] - x0) * k * s).toFixed(1)} ${(oy + (y1 - p[1]) * s).toFixed(1)}`)
    .join('');
  return (
    <svg className="thumb" viewBox="0 0 48 48" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Walks(p: Props) {
  const [adding, setAdding] = useState(false);
  const [steps, setSteps] = useState('');
  const [day, setDay] = useState(0);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [stepsError, setStepsError] = useState<string | null>(null);
  const max = Math.max(p.settings.goalSteps * 1.25, ...p.week.map((d) => d.steps));
  const total = p.week.reduce((a, d) => a + d.distance, 0);
  const sorted = p.walks.map((w, i) => ({ w, i })).sort((a, b) => b.w.start - a.w.start);
  const goalY = 100 - (p.settings.goalSteps / max) * 100;

  return (
    <section className="walks" aria-labelledby="walks-title">
      <h2 id="walks-title" className="section-title">This week</h2>
      <div className="week">
        <div className="week-chart" role="img" aria-label={`Steps per day for the last 7 days. ${p.week.map((d) => `${new Date(d.start).toLocaleDateString('en-GB', { weekday: 'long' })}: ${d.steps}`).join(', ')}`}>
          <div className="goal-line" style={{ top: `calc(${goalY / 100} * (100% - 20px))` }}><span className="mono">goal</span></div>
          {p.week.map((d) => {
            const h = (d.steps / max) * 100;
            const met = d.steps >= p.settings.goalSteps;
            return (
              <div key={d.key} className="week-col">
                <div className="week-bar-wrap">
                  <div className={`week-bar ${met ? 'met' : ''} ${d.steps === 0 ? 'rest' : ''}`} style={{ height: `${Math.max(h, 1.5)}%` }} />
                </div>
                <span className="week-day">{new Date(d.start).toLocaleDateString('en-GB', { weekday: 'narrow' })}</span>
              </div>
            );
          })}
        </div>
        <div className="week-stats">
          <div><p className="tile-label">Walked</p><p className="tile-num">{fmtDist(total)}</p></div>
          <div><p className="tile-label">Streak</p><p className="tile-num">{p.streak} d</p></div>
          <div><p className="tile-label">Banked</p><p className="tile-num">{p.bank}</p></div>
          <div><p className="tile-label">Caught</p><p className="tile-num">{p.catches}×</p></div>
        </div>
      </div>

      <div className="walks-head">
        <h2 className="section-title">Your trail</h2>
        <button className="chip" onClick={() => setAdding((x) => !x)} aria-expanded={adding}>Log steps by hand</button>
        <GpxImport existingWalks={p.walks} settings={p.settings} now={p.now} stalls={p.stalls} origin={p.origin} onImport={p.onImportWalks} />
      </div>
      {adding && (
        <form
          className="add-steps"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.round(Number(steps));
            if (!n || n < 1 || n > 100000) {
              setStepsError('Enter between 1 and 100,000 steps.');
              return;
            }
            setStepsError(null);
            const d = new Date(p.now);
            d.setDate(d.getDate() - day);
            const at = day === 0 ? p.now : new Date(d.setHours(20, 0, 0, 0)).getTime();
            p.onAddSteps(n, at);
            setSteps('');
            setAdding(false);
          }}
        >
          <label>
            <span className="tile-label">Steps</span>
            <input name="steps" autoComplete="off" inputMode="numeric" pattern="[0-9]*" aria-invalid={!!stepsError} aria-describedby={stepsError ? 'steps-error' : undefined} value={steps} onChange={(e) => setSteps(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 3200…" />
          </label>
          <label>
            <span className="tile-label">When</span>
            <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
              <option value={0}>Today</option>
              <option value={1}>Yesterday</option>
              <option value={2}>2 days ago</option>
            </select>
          </label>
          {stepsError && <p id="steps-error" className="field-error" role="alert">{stepsError}</p>}
          <button className="btn-secondary" type="submit">Add steps</button>
          <p className="tile-sub full">
            For a treadmill or a walk you didn’t record. Counted at {p.settings.strideM.toFixed(2)} m a step. It walks these off the map.
          </p>
        </form>
      )}

      {sorted.length === 0 ? (
        <div className="empty">
          <p className="says">Your trail is empty.</p>
          <p className="tile-sub">Every walk you record lands here, and It walks each one after you.</p>
        </div>
      ) : (
        <ol className="walk-list">
          {sorted.map(({ w, i }) => (
            <li key={w.id} className="walk-item">
              <button className="walk-main" onClick={() => p.onShow(i)}>
                <Thumb w={w} />
                <span className="walk-text">
                  <strong title={w.name}>{w.name ?? 'Walk'}</strong>
                  <small>{agoPhrase(w.start, p.now)} · {w.points.length ? fmtDuration(w.end - w.start, true) : 'logged by hand'} · {plural(w.steps, 'step')}</small>
                </span>
                <span className="walk-nums">{fmtDist(w.distance)}</span>
                <span className="sr-only">Show on map</span>
              </button>
              {confirm === w.id ? (
                <span className="confirm">
                  <button className="link danger" onClick={() => { p.onDelete(w.id); setConfirm(null); }}>Delete</button>
                  <button className="link" onClick={() => setConfirm(null)}>Keep</button>
                </span>
              ) : (
                <button className="icon-btn" onClick={() => setConfirm(w.id)} aria-label={`Delete ${w.name ?? 'walk'}`}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 6h10M8 6V4h4v2M7 6l1 10h4l1-10" /></svg>
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
