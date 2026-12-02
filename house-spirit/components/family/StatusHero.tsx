"use client";

import { useState } from "react";
import type { HouseState } from "@/lib/house";
import type { HouseAlert } from "@/lib/types";
import { HouseDiorama } from "@/components/diorama/HouseDiorama";
import { deriveState, windowBlocks } from "@/components/diorama/state";
import { hourLabel, possessive, relativeTime } from "@/lib/client/format";

type Mood = HouseState["status"]["mood"];

const SENDER_KEY = "house-spirit:sender";

/** The name the family typed in the knock or message form, else the name given at setup. */
function senderName(fallback: string): string {
  try {
    const saved = JSON.parse(localStorage.getItem(SENDER_KEY) || "null");
    if (saved && typeof saved.fromName === "string" && saved.fromName.trim()) return saved.fromName.trim().slice(0, 40);
  } catch {
    /* nothing saved */
  }
  return fallback;
}

/** "Call Asha" as a primary button when a number is saved, else a quiet link to the field that adds it. */
function CallOrAdd({ house }: { house: HouseState["house"] }) {
  const dial = house.phone.replace(/[^\d+]/g, "");
  if (dial.replace(/\D/g, "").length >= 3) {
    return (
      <a className="btn btn-primary btn-call" href={`tel:${dial}`}>
        Call {house.elderName}
      </a>
    );
  }
  return (
    <a className="quietlink" href="#house-details" onClick={openHouseDetails}>
      Add {possessive(house.elderName)} phone number
    </a>
  );
}

/** The Disclosure listens for hash changes; clear the hash first so a second tap still opens it. */
function openHouseDetails() {
  if (window.location.hash === "#house-details") window.location.hash = "";
}

function AlertItem({ alert: a, data, onState }: { alert: HouseAlert; data: HouseState; onState: (s: HouseState) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { house } = data;

  const checked = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/household/${encodeURIComponent(house.id)}/ack`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: a.key, fromName: senderName(house.familyName) }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) throw new Error(body?.error || "Could not save that. Check your connection and try again.");
      onState(body as HouseState);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`alertitem alertitem-${a.level}`}>
      <MoodIcon mood={a.level} />
      <div className="alertitem-body">
        <p className="alertitem-title">
          <span className="sr-only">{a.level === "alert" ? "Alert: " : "Watch: "}</span>
          {a.title}
        </p>
        <p className="alertitem-detail">{a.detail}</p>
        <div className="alertitem-actions">
          <CallOrAdd house={house} />
          <button type="button" className="btn" onClick={checked} disabled={busy}>
            {busy ? "Saving" : "I\u2019ve checked in"}
          </button>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}

export function StatusHero({ data, onState }: { data: HouseState; onState: (s: HouseState) => void }) {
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
        <div className="hero-art">
          <HouseDiorama
            house={{ elderName: house.elderName, lang: house.lang, tz: house.tz, wakeHour: house.wakeHour, sleepHour: house.sleepHour }}
            status={status}
            unplayed={data.unplayed}
          />
        </div>
        <div className="hero-words">
          <p className="hero-mood">
            <MoodIcon mood={status.mood} />
            {status.mood === "calm" ? "Calm" : status.mood === "watch" ? "Watch" : "Alert"}
          </p>
          <h2 id="hero-title" className="hero-title">
            {headline}
          </h2>
          <p className="hero-sub">{sub}</p>
          {status.mood !== "calm" && (
            <div className="hero-call">
              <CallOrAdd house={house} />
            </div>
          )}
        </div>
      </div>
      <HouseLegend data={data} />
      {status.alerts.length > 0 && (
        <ul className="alerts" aria-label="What the spirit noticed">
          {status.alerts.map((a) => (
            <AlertItem key={a.key} alert={a} data={data} onState={onState} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The plain list view of the paper house: every fact the diorama shows, as text. The diorama itself is aria-hidden.
 */
function HouseLegend({ data }: { data: HouseState }) {
  const { house, status } = data;
  const d = deriveState({ house, status, unplayed: data.unplayed });
  const blocks = windowBlocks(house.wakeHour, house.sleepHour);
  const fmt = (h: number) => `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
  const lit = d.windows.filter((w) => w === "lit").length;
  const passed = d.windows.filter((w) => w !== "future").length;
  const taken = d.doses.filter((x) => x === "taken").length;
  const missed = d.doses.filter((x) => x === "missed").length;
  const due = d.doses.filter((x) => x === "due").length;
  const spirit =
    d.spirit === "machine"
      ? "by the answering machine, carrying your knock"
      : d.spirit === "door"
        ? "at the front door with a lantern, waiting"
        : d.spirit === "kitchen"
          ? "standing in the kitchen, watching the hall"
          : "sitting by the stove";
  return (
    <details className="legend">
      <summary>What the paper house shows</summary>
      <ul>
        <li>
          <b>Windows</b> are today&rsquo;s waking hours in {blocks.length} blocks ({blocks.map((b) => `${fmt(b.from)}–${fmt(b.to)}`).join(", ")}). A
          lit window means a voice was heard then. So far: {lit} of {passed} {passed === 1 ? "block" : "blocks"} lit.
        </li>
        <li>
          <b>The pill box</b> on the kitchen shelf has one card per dose today: {taken} standing (taken)
          {due ? `, ${due} half up (due now)` : ""}
          {missed ? `, ${missed} lying flat (missed)` : ""}.
        </li>
        <li>
          <b>The red light</b> on the answering machine is {d.led ? `on: ${data.unplayed} message${data.unplayed === 1 ? "" : "s"} not yet played` : "off: every message has been played"}.
        </li>
        <li>
          <b>The lamps</b> are {d.mood === "calm" ? "bright" : d.mood === "watch" ? "turned down" : "almost out"}, and <b>the spirit</b> is {spirit}.
        </li>
      </ul>
    </details>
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
