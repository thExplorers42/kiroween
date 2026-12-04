"use client";

import type { DayItem } from "@/lib/day";
import type { HouseState } from "@/lib/house";
import { localParts } from "@/lib/time";

const CX = 300;
const CY = 206;
const RX = 262;
const RY = 168;

function minutesOf(iso: string, tz: string): number {
  const p = localParts(new Date(iso), tz);
  return p.hh * 60 + p.mm;
}

function point(f: number) {
  const a = Math.PI * (1 - Math.max(0, Math.min(1, f)));
  return { x: CX + RX * Math.cos(a), y: CY - RY * Math.sin(a) };
}

function arcPath(f0: number, f1: number): string {
  const a = point(f0);
  const b = point(f1);
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} A ${RX} ${RY} 0 0 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** One line per moment, in plain words. Shared by the list under the arc and its screen-reader label. */
export function describe(it: DayItem, elder: string): string {
  switch (it.kind) {
    case "wake":
    case "voice":
      return `${elder} opened the house spirit`;
    case "dose": {
      const d = it.dose!;
      const what = `${d.medName}${d.doseLabel ? ` (${d.doseLabel})` : ""}`;
      return d.state === "taken" ? `Took ${what}` : d.state === "due" ? `${what} is due now` : d.state === "missed" ? `${what} not marked as taken` : `${what} later`;
    }
    case "chat": {
      const min = Math.max(1, Math.round(Number(it.detail ?? 0) / 60));
      return `Talked with the spirit (${min} min)`;
    }
    case "message":
      return "Heard a treat from the family";
    case "knock":
      return `${it.detail || "Family"} checked in`;
    case "knock_answered":
      return `${elder} answered: I am fine`;
    case "help":
      return `${elder} asked for help`;
    case "trick": {
      const [verdict, label] = (it.detail ?? "").split("|");
      return verdict === "trick" ? `A trick turned away: ${label || "a scam message"}` : verdict === "careful" ? "Checked a message: told to be careful" : "Checked a message: it looked safe";
    }
    case "opened": {
      const [what, label] = (it.detail ?? "").split("|");
      return what === "call" ? `Called ${label}` : what === "music" ? `Played ${label}` : `Directions to ${label}`;
    }
  }
}

function tone(it: DayItem): "safe" | "trick" | "watch" | "later" | "plain" {
  if (it.kind === "dose") {
    const s = it.dose!.state;
    return s === "taken" ? "safe" : s === "missed" ? "trick" : s === "due" ? "watch" : "later";
  }
  if (it.kind === "trick") return it.detail?.startsWith("trick") ? "trick" : "plain";
  if (it.kind === "help") return "trick";
  return "plain";
}

/** Her waking day as one arc, wake to sleep, with each moment pinned where it happened (after Maga's family view). */
export function DayArc({ data }: { data: HouseState }) {
  const { house, status, day } = data;
  const tz = house.tz;
  const start = house.wakeHour * 60;
  const end = house.sleepHour * 60;
  const span = Math.max(60, end - start);
  const frac = (iso: string) => (minutesOf(iso, tz) - start) / span;
  const nowF = frac(status.now);
  const marks = day.filter((it) => it.kind !== "wake" && it.kind !== "voice");
  const label = `${house.elderName}'s day so far: ${marks
    .filter((m) => !m.future)
    .map((m) => `${m.time} ${describe(m, house.elderName)}`)
    .join("; ") || "nothing yet"}.`;

  return (
    <figure className="arc">
      <svg viewBox="0 0 600 236" role="img" aria-label={label}>
        <path d={arcPath(0, 1)} className="arc-rest" />
        {nowF > 0 ? <path d={arcPath(0, Math.min(1, nowF))} className="arc-past" /> : null}
        <text x={point(0).x} y={CY + 24} className="arc-end" textAnchor="middle">
          {String(house.wakeHour).padStart(2, "0")}:00
        </text>
        <text x={point(1).x} y={CY + 24} className="arc-end" textAnchor="middle">
          {String(house.sleepHour % 24).padStart(2, "0")}:00
        </text>
        {start < 720 && end > 720 ? (
          <text x={point((720 - start) / span).x} y={point((720 - start) / span).y - 16} className="arc-end" textAnchor="middle">
            Noon
          </text>
        ) : null}
        {marks.map((it, i) => {
          const f = frac(it.at);
          if (f < -0.02 || f > 1.02) return null;
          const p = point(f);
          const t = tone(it);
          if (it.kind === "chat") {
            const q = { x: CX + (RX - 22) * Math.cos(Math.PI * (1 - f)), y: CY - (RY - 22) * Math.sin(Math.PI * (1 - f)) };
            return <circle key={it.key} cx={q.x} cy={q.y} r="5" className="arc-talk" />;
          }
          return (
            <g key={it.key} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} className={`arc-mark is-${t} k-${it.kind}`} style={{ ["--i" as string]: i }}>
              <circle r="15" />
              <Glyph kind={it.kind} state={it.dose?.state} />
            </g>
          );
        })}
        {nowF >= 0 && nowF <= 1 ? (
          <g transform={`translate(${point(nowF).x.toFixed(1)} ${point(nowF).y.toFixed(1)})`} className="arc-now">
            <circle r="20" className="arc-now-halo" />
            <circle r="8" />
          </g>
        ) : null}
      </svg>
      <figcaption className="arc-legend">
        <span>
          <i className="lg is-safe" /> Taken
        </span>
        <span>
          <i className="lg is-watch" /> Due
        </span>
        <span>
          <i className="lg is-trick" /> Missed or trick
        </span>
        <span>
          <i className="lg is-talk" /> Talk
        </span>
        <span>
          <i className="lg is-now" /> Now
        </span>
      </figcaption>
    </figure>
  );
}

function Glyph({ kind, state }: { kind: DayItem["kind"]; state?: string }) {
  if (kind === "dose" && state === "taken") return <path d="M-6 0 L-2 4.5 L6.5 -4.5" className="g-stroke" />;
  if (kind === "dose") return <rect x="-7" y="-3.5" width="14" height="7" rx="3.5" className="g-fill" transform="rotate(-35)" />;
  if (kind === "trick")
    return <path d="M-9 -3 Q-4 -7 0 -4 Q4 -7 9 -3 Q9 4 4 5 Q2 5 0 2 Q-2 5 -4 5 Q-9 4 -9 -3 Z" className="g-fill" />;
  if (kind === "opened") return <path d="M-3 -7 L-3 4 A3 3 0 1 1 -5 1.5 M-3 -7 L6 -8.5 L6 2.5 A3 3 0 1 1 4 0" className="g-stroke" />;
  if (kind === "help") return <path d="M0 -7 V2 M0 6 V6.5" className="g-stroke" />;
  if (kind === "knock" || kind === "knock_answered") return <circle r="4" className="g-fill" />;
  return <circle r="3.5" className="g-fill" />;
}

function ticketTitle(it: DayItem): string {
  switch (it.kind) {
    case "dose":
      return it.dose!.medName;
    case "trick":
      return it.detail?.startsWith("trick") ? "A trick turned away" : "A message checked";
    case "chat":
      return "A talk with the spirit";
    case "message":
      return "A note played";
    case "wake":
      return "Up and about";
    case "opened": {
      const [what, label] = (it.detail ?? "").split("|");
      if (what === "call") return `Called ${label}`;
      if (what === "music") return `Played ${label}`;
      return `The way to ${label}`;
    }
    case "knock":
      return "A knock";
    case "knock_answered":
      return "All is well";
    case "help":
      return "Asked for help";
    default:
      return "A moment";
  }
}

function stampOf(it: DayItem): string | null {
  if (it.kind !== "dose") return it.kind === "trick" && it.detail?.startsWith("trick") ? "Caught" : null;
  const s = it.dose!.state;
  if (s === "taken") return "Taken";
  if (s === "missed") return "Missed";
  if (s === "due") return "Now";
  return "Later";
}

/** The day as paper tickets on a thread. The arc stays in this file for the same moments; the strip is what the family sees. */
export function DayList({ data }: { data: HouseState }) {
  const items = data.day.filter((it) => it.kind !== "voice");
  if (!items.length) return <p className="empty">The day is a blank paper ticket. The first talk or tablet pins itself here.</p>;
  return (
    <ol className="timeline">
      {items.map((it, i) => {
        const stamp = stampOf(it);
        const later = it.future || it.dose?.state === "upcoming";
        return (
          <li key={it.key} className={`ev${later ? " later" : ""}${i === items.length - 1 ? " last" : ""} is-${tone(it)}`}>
            <span className="thread" aria-hidden="true" />
            <time>{it.time}</time>
            <i className="pin" aria-hidden="true" />
            <div className="ticket">
              <div>
                <b>{ticketTitle(it)}</b>
                <span className="sub">{describe(it, data.house.elderName)}</span>
              </div>
              {stamp ? <span className="stamp">{stamp}</span> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
