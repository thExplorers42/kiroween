"use client";

import { hourLabel } from "@/lib/client/format";

export interface Rules {
  quietHours: number;
  wakeHour: number;
  sleepHour: number;
  graceMin: number;
  /** Minutes to wait for an answer to a knock. Left out where the knock does not apply (setup). */
  knockTimeoutMin?: number;
}

export const DEFAULT_RULES: Rules = { quietHours: 4, wakeHour: 8, sleepHour: 21, graceMin: 60 };

const GRACE_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240];
const KNOCK_OPTIONS = [5, 10, 15, 20, 30, 45, 60];

/** Keeps a rules object inside the ranges the API accepts. */
export function clampRules(r: Rules): Rules {
  const quietHours = Math.min(12, Math.max(1, r.quietHours));
  const wakeHour = Math.min(12, Math.max(0, r.wakeHour));
  const sleepHour = Math.min(24, Math.max(wakeHour + 6, r.sleepHour));
  const graceMin = Math.min(240, Math.max(15, r.graceMin));
  if (r.knockTimeoutMin === undefined) return { quietHours, wakeHour, sleepHour, graceMin };
  const knockTimeoutMin = Math.min(60, Math.max(5, Math.round(r.knockTimeoutMin)));
  return { quietHours, wakeHour, sleepHour, graceMin, knockTimeoutMin };
}

/**
 * The two alert rules written as sentences, with the numbers as inline controls.
 * "Tell me if no voice is heard for [4] hours between [8:00] and [21:00]."
 */
export function RuleSentences({
  value,
  onChange,
  idPrefix,
}: {
  value: Rules;
  onChange: (next: Rules) => void;
  idPrefix: string;
}) {
  const set = (patch: Partial<Rules>) => onChange(clampRules({ ...value, ...patch }));
  const sleepOptions: number[] = [];
  for (let h = value.wakeHour + 6; h <= 24; h++) sleepOptions.push(h);
  const graceOptions = GRACE_OPTIONS.includes(value.graceMin)
    ? GRACE_OPTIONS
    : [...GRACE_OPTIONS, value.graceMin].sort((a, b) => a - b);

  const knockOptions =
    value.knockTimeoutMin === undefined || KNOCK_OPTIONS.includes(value.knockTimeoutMin)
      ? KNOCK_OPTIONS
      : [...KNOCK_OPTIONS, value.knockTimeoutMin].sort((a, b) => a - b);

  return (
    <div className="rules">
      <p className="rule">
        <span>Tell me if no voice is heard for</span>{" "}
        <span className="stepper" role="group" aria-label="Quiet hours before an alert">
          <button
            type="button"
            className="stepper-btn"
            aria-label="Fewer hours"
            disabled={value.quietHours <= 1}
            onClick={() => set({ quietHours: value.quietHours - 1 })}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 12h12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
          <output className="stepper-value" aria-live="polite" id={`${idPrefix}-quiet`}>
            {value.quietHours}
          </output>
          <button
            type="button"
            className="stepper-btn"
            aria-label="More hours"
            disabled={value.quietHours >= 12}
            onClick={() => set({ quietHours: value.quietHours + 1 })}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 12h12M12 6v12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </span>{" "}
        <span>{value.quietHours === 1 ? "hour" : "hours"} between</span>{" "}
        <label className="sr-only" htmlFor={`${idPrefix}-wake`}>
          Waking hour
        </label>
        <select
          id={`${idPrefix}-wake`}
          className="inline-select"
          value={value.wakeHour}
          onChange={(e) => set({ wakeHour: Number(e.target.value) })}
        >
          {Array.from({ length: 13 }, (_, h) => (
            <option key={h} value={h}>
              {hourLabel(h)}
            </option>
          ))}
        </select>{" "}
        <span>and</span>{" "}
        <label className="sr-only" htmlFor={`${idPrefix}-sleep`}>
          Bedtime hour
        </label>
        <select
          id={`${idPrefix}-sleep`}
          className="inline-select"
          value={value.sleepHour}
          onChange={(e) => set({ sleepHour: Number(e.target.value) })}
        >
          {sleepOptions.map((h) => (
            <option key={h} value={h}>
              {hourLabel(h)}
            </option>
          ))}
        </select>
        <span>.</span>
      </p>
      <p className="rule">
        <span>Tell me if a dose is not confirmed</span>{" "}
        <label className="sr-only" htmlFor={`${idPrefix}-grace`}>
          Minutes after the dose time
        </label>
        <select
          id={`${idPrefix}-grace`}
          className="inline-select"
          value={value.graceMin}
          onChange={(e) => set({ graceMin: Number(e.target.value) })}
        >
          {graceOptions.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>{" "}
        <span>minutes after its time.</span>
      </p>
      {value.knockTimeoutMin !== undefined && (
        <p className="rule">
          <span>Alert me if a knock is not answered within</span>{" "}
          <label className="sr-only" htmlFor={`${idPrefix}-knock`}>
            Minutes to wait for an answer to a knock
          </label>
          <select
            id={`${idPrefix}-knock`}
            className="inline-select"
            value={value.knockTimeoutMin}
            onChange={(e) => set({ knockTimeoutMin: Number(e.target.value) })}
          >
            {knockOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>{" "}
          <span>minutes.</span>
        </p>
      )}
    </div>
  );
}
