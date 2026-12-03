import { useEffect, useState } from 'react';
import type { Origin, Walk, Settings, Stall } from '../lib/types';
import { GpxImport } from './GpxImport';
import { agoPhrase, fmtDist, fmtDuration, fmtInt, plural, BANK_MULTIPLE, type DayStat } from '../lib/stats';
import { Glyph, walkName } from './Ribbon';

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
  /** Bumped to open the "add steps by hand" form from elsewhere. */
  openAdd: number;
  onRest: () => void;
  onTape: () => void;
  onShow: (index: number) => void;
  onDelete: (id: string) => void;
  onAddSteps: (steps: number, at: number) => void;
  onImportWalks: (walks: Walk[]) => void;
}

export function Walks(p: Props) {
  const [adding, setAdding] = useState(false);
  const [steps, setSteps] = useState('');
  const [day, setDay] = useState(0);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [stepsError, setStepsError] = useState<string | null>(null);
  useEffect(() => {
    if (p.openAdd) setAdding(true);
  }, [p.openAdd]);
  const today = p.week[p.week.length - 1];
  const max = Math.max(p.settings.goalSteps * 1.25, ...p.week.map((d) => d.steps));
  const total = p.week.reduce((a, d) => a + d.distance, 0);
  const sorted = p.walks.map((w, i) => ({ w, i })).sort((a, b) => b.w.start - a.w.start);
  const goalY = 100 - (p.settings.goalSteps / max) * 100;

  return (
    <section className="walks" aria-labelledby="walks-title">
      <h1 id="walks-title" className="d page-title">Your walks</h1>
      <div className="card week">
        <div className="week-top">
          <span><b className="num">{fmtInt(today?.steps ?? 0)}</b> <small>of {fmtInt(p.settings.goalSteps)} steps today</small></span>
          <span className="sub">{fmtDist(total)} this week</span>
        </div>
        <div className="week-chart" role="img" aria-label={`Steps per day for the last 7 days. ${p.week.map((d) => `${new Date(d.start).toLocaleDateString('en-GB', { weekday: 'long' })}: ${d.steps}`).join(', ')}`}>
          <div className="goal-line" style={{ top: `calc(${goalY / 100} * (100% - 22px))` }}><span>goal</span></div>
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
      </div>
      <div className="tiles">
        <div><span>Streak</span><b className="num">{p.streak} {p.streak === 1 ? 'day' : 'days'}</b></div>
        <div><span>Rest days</span><b className="num">{p.bank}</b></div>
        <div><span>Caught</span><b className="num">{p.catches}×</b></div>
      </div>
      <p className="sub rest-note">
        {p.bank > 0 ? (
          <>You have {plural(p.bank, 'rest day')} banked. <button className="link" onClick={p.onRest}>Spend one: It waits 24 h</button></>
        ) : (
          <>Walk {fmtInt(p.settings.goalSteps * BANK_MULTIPLE)} steps in a day to bank a rest day.</>
        )}
      </p>

      <div className="walks-head">
        <h2 className="section-title">Every walk</h2>
        {p.walks.length > 0 && <button className="chip" onClick={p.onTape}>Replay the week</button>}
        <button className="chip" onClick={() => setAdding((x) => !x)} aria-expanded={adding}>Add steps by hand</button>
        <GpxImport existingWalks={p.walks} settings={p.settings} now={p.now} stalls={p.stalls} origin={p.origin} onImport={p.onImportWalks} />
      </div>
      {adding && (
        <form
          className="add-steps"
          onSubmit={(e) => {
            e.preventDefault();
            const raw = Number(String(steps).replace(/[,\s]/g, ''));
            const n = Math.round(raw);
            if (!Number.isFinite(raw) || raw < 1 || n > 100000) {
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
            <span className="field-label">Steps</span>
            <input name="steps" autoComplete="off" inputMode="numeric" pattern="[0-9]*" aria-invalid={!!stepsError} aria-describedby={stepsError ? 'steps-error' : undefined} value={steps} onChange={(e) => setSteps(e.target.value.replace(/\D/g, ''))} placeholder="e.g. 3200…" />
          </label>
          <label>
            <span className="field-label">When</span>
            <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
              <option value={0}>Today</option>
              <option value={1}>Yesterday</option>
              <option value={2}>2 days ago</option>
            </select>
          </label>
          {stepsError && <p id="steps-error" className="field-error" role="alert">{stepsError}</p>}
          <button className="btn-secondary" type="submit">Add steps</button>
          <p className="sub full">For a treadmill or a walk you didn’t record. It walks these too, off the map.</p>
        </form>
      )}

      {sorted.length === 0 ? (
        <div className="empty">
          <p className="d">No walks yet.</p>
          <p className="sub">Tap Walk on the first screen. Every walk lands here, and It walks each one after you.</p>
        </div>
      ) : (
        <ol className="walk-list">
          {sorted.map(({ w, i }) => (
            <li key={w.id} className="walk-item">
              <button className="walk-main" onClick={() => p.onShow(i)}>
                <span className="g"><Glyph walk={w} /></span>
                <span className="walk-text">
                  <strong title={walkName(w)}>{walkName(w)}</strong>
                  <small>{agoPhrase(w.start, p.now)} · {w.stepSource === 'manual' ? 'added by hand' : fmtDuration(w.end - w.start, true)} · {plural(w.steps, 'step')}</small>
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
