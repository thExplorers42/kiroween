"use client";

import type { Med } from "@/lib/types";

export interface MedDraft {
  key: string;
  name: string;
  doseLabel: string;
  times: string[];
  active: boolean;
}

export const MAX_MEDS = 12;
export const MAX_TIMES = 6;

let counter = 0;
export function newKey(): string {
  counter += 1;
  return `m${Date.now().toString(36)}${counter}`;
}

export function blankMed(): MedDraft {
  return { key: newKey(), name: "", doseLabel: "", times: ["08:00"], active: true };
}

export function toDrafts(meds: Med[]): MedDraft[] {
  return meds.map((m) => ({ key: `id${m.id}`, name: m.name, doseLabel: m.doseLabel, times: [...m.times], active: m.active }));
}

/** The payload shape the API expects. */
export function fromDrafts(drafts: MedDraft[]) {
  return drafts.map((d) => ({
    name: d.name.trim(),
    doseLabel: d.doseLabel.trim(),
    times: [...new Set(d.times.filter(Boolean))].sort(),
    active: d.active,
  }));
}

/** Stable comparison key, so a poll does not clobber an unsaved edit. */
export function medsSignature(list: ReturnType<typeof fromDrafts>): string {
  return JSON.stringify(list);
}

/** Problems keyed by draft key. Empty object means the list can be saved. */
export function validateMeds(drafts: MedDraft[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const d of drafts) {
    if (!d.name.trim()) errors[d.key] = "Give this medicine a name, or remove it.";
    else if (!d.times.some(Boolean)) errors[d.key] = "Add at least one time.";
  }
  return errors;
}

export function MedRows({
  rows,
  onChange,
  errors = {},
  showActive = false,
  elderName,
}: {
  rows: MedDraft[];
  onChange: (rows: MedDraft[]) => void;
  errors?: Record<string, string>;
  showActive?: boolean;
  elderName?: string;
}) {
  const update = (key: string, patch: Partial<MedDraft>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="medrows">
      {rows.length === 0 && <p className="muted">No medicines yet. Add the first one below.</p>}
      {rows.map((r, i) => {
        const err = errors[r.key];
        const errId = `${r.key}-err`;
        return (
          <fieldset key={r.key} className="medrow" aria-describedby={err ? errId : undefined}>
            <legend className="medrow-legend">{r.name.trim() || `Medicine ${i + 1}`}</legend>
            <div className="medrow-fields">
              <div className="field">
                <label htmlFor={`${r.key}-name`}>Name</label>
                <input
                  id={`${r.key}-name`}
                  className="input"
                  value={r.name}
                  maxLength={60}
                  placeholder="Blood pressure tablet"
                  aria-invalid={err && !r.name.trim() ? true : undefined}
                  onChange={(e) => update(r.key, { name: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`${r.key}-dose`}>Dose</label>
                <input
                  id={`${r.key}-dose`}
                  className="input"
                  value={r.doseLabel}
                  maxLength={60}
                  placeholder="1 tablet with water"
                  onChange={(e) => update(r.key, { doseLabel: e.target.value })}
                />
              </div>
            </div>
            <div className="medrow-times" role="group" aria-label={`Times for ${r.name.trim() || `medicine ${i + 1}`}`}>
              <span className="label">Times</span>
              <ul className="medrow-timelist">
                {r.times.map((t, ti) => (
                  <li key={ti} className="medrow-time">
                    <input
                      type="time"
                      className="input"
                      value={t}
                      aria-label={`Time ${ti + 1}`}
                      onChange={(e) => {
                        const times = [...r.times];
                        times[ti] = e.target.value;
                        update(r.key, { times });
                      }}
                    />
                    {r.times.length > 1 && (
                      <button
                        type="button"
                        className="iconbtn"
                        aria-label={`Remove time ${t || ti + 1}`}
                        onClick={() => update(r.key, { times: r.times.filter((_, j) => j !== ti) })}
                      >
                        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                        </svg>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {r.times.length < MAX_TIMES && (
                <button
                  type="button"
                  className="linkbtn"
                  onClick={() => update(r.key, { times: [...r.times, nextTime(r.times)] })}
                >
                  + Add a time
                </button>
              )}
            </div>
            <div className="medrow-foot">
              {showActive ? (
                <label className="check">
                  <input type="checkbox" checked={r.active} onChange={(e) => update(r.key, { active: e.target.checked })} />
                  <span>Remind {elderName || "them"} about this</span>
                </label>
              ) : (
                <span />
              )}
              <button type="button" className="linkbtn linkbtn-danger" onClick={() => onChange(rows.filter((x) => x.key !== r.key))}>
                Remove medicine
              </button>
            </div>
            {err && (
              <p id={errId} className="form-error" role="alert">
                {err}
              </p>
            )}
          </fieldset>
        );
      })}
      {rows.length < MAX_MEDS && (
        <button type="button" className="btn medrows-add" onClick={() => onChange([...rows, blankMed()])}>
          + Add a medicine
        </button>
      )}
    </div>
  );
}

function nextTime(times: string[]): string {
  const last = [...times].filter(Boolean).sort().pop();
  if (!last) return "08:00";
  const h = Math.min(22, Number(last.slice(0, 2)) + 6);
  return `${String(h).padStart(2, "0")}:00`;
}
