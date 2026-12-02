"use client";

import type { HouseState } from "@/lib/house";
import { hourLabel, possessive, relativeTime } from "@/lib/client/format";

type Mood = HouseState["status"]["mood"];

/** A small lantern. The flame is steady when calm and flickers gently on alert. */
export function Lantern({ mood, size = 72 }: { mood: Mood; size?: number }) {
  return (
    <svg className="lantern" data-mood={mood} viewBox="0 0 64 80" width={size} height={size * 1.25} aria-hidden="true">
      <circle className="lantern-glow" cx="32" cy="46" r="26" />
      <path d="M26 6h12M32 2v4" className="lantern-metal" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M20 16h24l-3-8H23z" className="lantern-cap" />
      <rect x="18" y="16" width="28" height="48" rx="6" className="lantern-glass" />
      <path d="M18 30h28M18 54h28" className="lantern-metal" strokeWidth="1.5" fill="none" opacity="0.35" />
      <g className="lantern-flame">
        <path d="M32 30c5 7 7 11 7 15a7 7 0 0 1-14 0c0-4 2-8 7-15z" className="flame-outer" />
        <path d="M32 38c2.5 3.5 3.5 5.5 3.5 7.5a3.5 3.5 0 0 1-7 0c0-2 1-4 3.5-7.5z" className="flame-inner" />
      </g>
      <rect x="29" y="52" width="6" height="6" rx="1.5" className="lantern-wick" />
      <path d="M16 64h32l-2 8H18z" className="lantern-cap" />
    </svg>
  );
}

export function StatusHero({ data }: { data: HouseState }) {
  const { house, status } = data;
  const elder = house.elderName;
  const headline =
    status.mood === "calm"
      ? `All is well in ${possessive(elder)} house.`
      : status.mood === "watch"
        ? "Keep an eye on things."
        : `${elder} may need you.`;

  const voice = status.lastVoiceAt
    ? `A voice was heard ${relativeTime(status.lastVoiceAt, status.now, house.tz)}.`
    : "No voice heard yet today.";
  const sub =
    status.mood === "calm"
      ? status.awake
        ? `${voice} Nothing needs your attention.`
        : `It is outside ${possessive(elder)} waking hours, so quiet is expected until ${hourLabel(house.wakeHour)}.`
      : status.mood === "watch"
        ? "Nothing urgent yet. Here is what the spirit noticed."
        : "Something needs a check. A phone call is the quickest way to know.";

  return (
    <section className={`card hero hero-${status.mood}`} aria-labelledby="hero-title">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {headline} {status.alerts.length > 0 ? `${status.alerts.length} ${status.alerts.length === 1 ? "thing" : "things"} noticed.` : ""}
      </p>
      <div className="hero-top">
        <Lantern mood={status.mood} />
        <div className="hero-words">
          <p className="hero-mood">
            <MoodIcon mood={status.mood} />
            {status.mood === "calm" ? "Calm" : status.mood === "watch" ? "Watch" : "Alert"}
          </p>
          <h2 id="hero-title" className="hero-title">
            {headline}
          </h2>
          <p className="hero-sub">{sub}</p>
        </div>
      </div>
      {status.alerts.length > 0 && (
        <ul className="alerts" aria-label="What the spirit noticed">
          {status.alerts.map((a) => (
            <li key={a.key} className={`alertitem alertitem-${a.level}`}>
              <MoodIcon mood={a.level} />
              <div>
                <p className="alertitem-title">
                  <span className="sr-only">{a.level === "alert" ? "Alert: " : "Watch: "}</span>
                  {a.title}
                </p>
                <p className="alertitem-detail">{a.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function MoodIcon({ mood }: { mood: Mood }) {
  if (mood === "calm")
    return (
      <svg className="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (mood === "watch")
    return (
      <svg className="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 7v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="12" cy="16.5" r="1.3" fill="currentColor" />
      </svg>
    );
  return (
    <svg className="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M12 3l10 18H2z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 10v5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="18" r="1.2" fill="currentColor" />
    </svg>
  );
}
