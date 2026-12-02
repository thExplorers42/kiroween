"use client";
/**
 * Paper day: the family view of one day at the elder's house. A strip of card with the toy house pinned at the top,
 * then one die-cut ticket per moment, a "Now" flag, and the doses still to come as blind prints.
 */
import { useState } from "react";
import type { HouseState } from "@/lib/house";
import type { DayItem } from "@/lib/day";
import type { HouseAlert } from "@/lib/types";
import { Icon, type IconName } from "@/components/paper/Icons";
import { formatTime, hourLabel, possessive, relativeTime, slotLabel } from "@/lib/client/format";

const SENDER_KEY = "house-spirit:sender";
const NUM = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const numWord = (n: number) => (n <= 10 ? NUM[n] : String(n));

/* ---------------------------------------------------------------- headline */

export interface Headline {
  tone: "calm" | "watch" | "alert" | "night" | "new";
  title: string;
  sub: string;
}

export function headline(data: HouseState): Headline {
  const { house, status } = data;
  const elder = house.elderName;
  const taken = status.slots.filter((s) => s.state === "taken").length;
  const total = status.slots.length;
  const doseLine = total === 0 ? "" : taken === total ? ` All ${total === 1 ? "medicine" : `${total} medicines`} taken.` : ` ${numWord(taken)} of ${total} medicines taken.`;
  const heard = status.lastVoiceAt ? `Heard in the kitchen ${relativeTime(status.lastVoiceAt, status.now, house.tz)}.` : "";

  if (!status.lastSeenAt) {
    return {
      tone: "new",
      title: `Set up ${possessive(elder)} tablet`,
      sub: "Open the link below on the tablet that will stay in the kitchen. This page fills in from there.",
    };
  }
  const by = (r: HouseAlert["reason"]) => status.alerts.find((a) => a.reason === r);
  const help = by("help");
  if (help) return { tone: "alert", title: `${elder} asked for help`, sub: "Please call now." };
  const missed = status.slots.filter((s) => s.state === "missed");
  const missedOpen = missed.filter((s) => status.alerts.some((a) => a.key === `missed:${s.medId}:${s.slot}:${s.date}`));
  if (missedOpen.length) {
    const s = missedOpen[0];
    return {
      tone: "alert",
      title: `${elder} hasn’t taken ${s.medName}`,
      sub: `It was due at ${slotLabel(s.slot)}. A quick call usually sorts it.`,
    };
  }
  const quiet = by("quiet");
  if (quiet) return { tone: "alert", title: "The house is too quiet", sub: `${quiet.detail} A call or a knock will tell you she’s fine.` };
  const knock = by("knock_unanswered");
  if (knock) return { tone: "watch", title: "No answer to your knock", sub: knock.detail };
  const due = status.slots.filter((s) => s.state === "due");
  if (due.length) return { tone: "watch", title: `${due[0].medName} is due now`, sub: `The tablet is reminding ${elder}.${doseLine}` };
  const off = by("offline");
  if (off) return { tone: "watch", title: "The kitchen tablet is off", sub: off.detail };
  if (!status.awake) {
    return { tone: "night", title: `Night at ${possessive(elder)}`, sub: `Quiet is expected until ${hourLabel(house.wakeHour)}.${doseLine}` };
  }
  if (!status.lastVoiceAt) return { tone: "calm", title: `Morning at ${possessive(elder)}`, sub: `Nothing heard yet today.${doseLine}` };
  return { tone: "calm", title: `A good day at ${possessive(elder)}`, sub: `${heard}${doseLine}` };
}

/* ---------------------------------------------------------------- the toy house plate */

/** The papercraft house close up. Daylight when all is well; dusk, lamp lit and the spirit waiting at the door, when the house is too quiet or something is missed. */
export function HousePlate({ dusk, className = "" }: { dusk: boolean; className?: string }) {
  return (
    <figure className={`plate ${dusk ? "is-dusk" : ""} ${className}`}>
      <div className="crop">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="plate-day" src="/paper/house-day.webp" alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="plate-dusk" src="/paper/house-dusk.webp" alt="" />
      </div>
      <i className="corner tl" />
      <i className="corner br" />
    </figure>
  );
}

/* ---------------------------------------------------------------- alerts */

function senderName(fallback: string): string {
  try {
    const saved = JSON.parse(localStorage.getItem(SENDER_KEY) || "null");
    if (saved && typeof saved.fromName === "string" && saved.fromName.trim()) return saved.fromName.trim().slice(0, 40);
  } catch {
    /* nothing saved */
  }
  return fallback;
}

export function CallButton({ house, className = "btn btn-primary" }: { house: HouseState["house"]; className?: string }) {
  const dial = house.phone.replace(/[^\d+]/g, "");
  if (dial.replace(/\D/g, "").length < 3) return null;
  return (
    <a className={className} href={`tel:${dial}`}>
      <Icon name="phone" size={22} /> Call {house.elderName}
    </a>
  );
}

function AlertTicket({ alert: a, data, onState }: { alert: HouseAlert; data: HouseState; onState: (s: HouseState) => void }) {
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
    <li className={`ticket alert-ticket alert-${a.level}`}>
      <span className={`chip ${a.level === "alert" ? "c-coral" : "c-butter"}`}>
        <Icon name={a.reason === "quiet" ? "moon" : a.reason === "missed_dose" || a.reason === "dose_due" ? "pill" : a.reason === "knock_unanswered" ? "knock" : "alert"} />
      </span>
      <div className="alert-body">
        <p className="alert-title">{a.title}</p>
        <p className="alert-detail">{a.detail}</p>
        <div className="alert-actions">
          <CallButton house={house} />
          {a.reason !== "knock_unanswered" && a.reason !== "help" && (
            <a className="btn" href="#knock">
              <Icon name="knock" size={22} /> Knock
            </a>
          )}
          <button type="button" className="btn" onClick={checked} disabled={busy}>
            {busy ? "Saving" : "I’ve checked"}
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

export function AlertList({ data, onState }: { data: HouseState; onState: (s: HouseState) => void }) {
  // "Due now" is already the headline and the next ticket on the strip; it never needs an action.
  const alerts = data.status.alerts.filter((a) => a.reason !== "dose_due");
  if (!alerts.length) return null;
  return (
    <ul className="alert-list" aria-label="Needs a check">
      {alerts.map((a) => (
        <AlertTicket key={a.key} alert={a} data={data} onState={onState} />
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------- the timeline */

function itemView(it: DayItem, data: HouseState): { icon: IconName; chip: string; title: string; sub: string; stamp?: { text: string; tone: "ok" | "bad" | "due" | "later" } } {
  const elder = data.house.elderName;
  switch (it.kind) {
    case "wake":
      return { icon: "sun", chip: "c-butter", title: "Up and about", sub: "Woke the kitchen tablet" };
    case "voice":
      return { icon: "sun", chip: "c-butter", title: "Up and about", sub: "Heard in the kitchen" };
    case "chat": {
      const min = Math.max(1, Math.round(Number(it.detail ?? 0) / 60));
      return { icon: "chat", chip: "c-coral", title: min >= 3 ? "A long chat" : "A chat", sub: `${min} ${min === 1 ? "minute" : "minutes"} with the spirit` };
    }
    case "message":
      return { icon: "note", chip: "c-butter", title: "Your note was played", sub: "On the kitchen tablet" };
    case "knock":
      return { icon: "knock", chip: "c-blind", title: `${it.detail || "Family"} knocked`, sub: `Asked ${elder} if all is well` };
    case "knock_answered":
      return { icon: "tick", chip: "c-sage", title: `${elder} said "I am fine"`, sub: it.detail === "voice" ? "Said it out loud" : "Tapped the big button" };
    case "help":
      return { icon: "alert", chip: "c-coral", title: `${elder} asked for help`, sub: "Heard words like “help”" };
    case "dose": {
      const d = it.dose!;
      const sub = d.doseLabel || "Medicine";
      if (d.state === "taken") {
        const late = d.takenAt ? minutesLate(d.slot, formatTime(d.takenAt, data.house.tz)) > data.house.graceMin : false;
        return { icon: "pill", chip: "c-sage", title: d.medName, sub: late ? `${sub} · due ${slotLabel(d.slot)}` : sub, stamp: { text: "Taken", tone: "ok" } };
      }
      if (d.state === "missed") return { icon: "pill", chip: "c-coral", title: d.medName, sub: `${sub} · due ${slotLabel(d.slot)}`, stamp: { text: "Not taken", tone: "bad" } };
      if (d.state === "due") return { icon: "pill", chip: "c-butter", title: d.medName, sub: data.status.lastSeenAt ? `${sub} · reminding now` : `${sub} · due now`, stamp: { text: "Due", tone: "due" } };
      return { icon: "pill", chip: "c-blind", title: d.medName, sub: "Later today", stamp: { text: "Later", tone: "later" } };
    }
  }
}

function minutesLate(slot: string, at: string): number {
  const [a, b] = slot.split(":").map(Number);
  const [c, d] = at.split(":").map(Number);
  return c * 60 + d - (a * 60 + b);
}

export function Timeline({ data }: { data: HouseState }) {
  const items = data.day ?? [];
  const nowTime = formatTime(data.status.now, data.house.tz);
  const past = items.filter((i) => !i.future);
  const later = items.filter((i) => i.future);
  if (!items.length) {
    return (
      <p className="timeline-empty">
        {data.status.lastSeenAt ? "Nothing yet today. Moments appear here as the day goes on." : "The day fills in here once the tablet is on."}
      </p>
    );
  }
  const row = (it: DayItem, i: number, all: DayItem[], isLater: boolean) => {
    const v = itemView(it, data);
    const last = isLater && i === all.length - 1;
    return (
      <li key={it.key} className={`ev${isLater ? " later" : ""}${last ? " last" : ""} ev-${v.stamp?.tone ?? "plain"}`}>
        <span className="thread" />
        <time>{slotLabel(it.time)}</time>
        <i className="pin" />
        <div className="ticket">
          <span className={`chip ${v.chip}`}>
            <Icon name={v.icon} />
          </span>
          <div className="ev-words">
            <b>{v.title}</b>
            <span className="sub">{v.sub}</span>
          </div>
          {v.stamp && (
            <span className={`stamp stamp-${v.stamp.tone}`}>
              {v.stamp.tone === "ok" && <Icon name="tick" size={14} className="" />}
              {v.stamp.text}
            </span>
          )}
        </div>
      </li>
    );
  };
  return (
    <ol className="timeline">
      {past.map((it, i) => row(it, i, past, false))}
      <li className={`nowflag${later.length ? "" : " last"}`} aria-label={`Now, ${nowTime}`}>
        <span className="thread" />
        <time>{slotLabel(nowTime)}</time>
        <i />
        <span className="tab">Now</span>
      </li>
      {later.map((it, i) => row(it, i, later, true))}
    </ol>
  );
}

/* ---------------------------------------------------------------- the whole day, zoomed out */

/** The house small on its hill, and the waking day as one ribbon: voice per hour, a pin per dose, and now. */
export function WholeDay({ data }: { data: HouseState }) {
  const { house, status } = data;
  const from = Math.max(0, Math.min(house.wakeHour, 23));
  const to = Math.max(from + 1, Math.min(house.sleepHour, 24));
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const max = Math.max(60, ...hours.map((h) => status.voiceByHour[h] ?? 0));
  const W = 360;
  const H = 96;
  const base = 70;
  const step = W / hours.length;
  const nowH = (() => {
    const t = formatTime(status.now, house.tz).split(":").map(Number);
    return t[0] + t[1] / 60;
  })();
  const x = (h: number) => ((h - from) / (to - from)) * W;
  const nowX = nowH >= from && nowH <= to ? x(nowH) : null;
  const labels = hours.filter((h) => (h - from) % 4 === 0);
  const busiest = hours.reduce((b, h) => ((status.voiceByHour[h] ?? 0) > (status.voiceByHour[b] ?? 0) ? h : b), hours[0]);
  const anyVoice = (status.voiceByHour[busiest] ?? 0) > 0;
  return (
    <section className="ticket side-card whole" aria-labelledby="whole-title">
      <div className="hill">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/paper/hill.webp" alt="" />
      </div>
      <h2 id="whole-title">{possessive(house.elderName)} whole day</h2>
      <svg className="ribbon" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Voice heard each hour from ${hourLabel(from)} to ${hourLabel(to)}, and today's doses.`}>
        {hours.map((h, i) => {
          const v = status.voiceByHour[h] ?? 0;
          const future = nowX !== null && h >= Math.ceil(nowH);
          const bh = v > 0 ? Math.max(5, (v / max) * 46) : 0;
          return future ? (
            <rect key={h} x={i * step + 2} y={base - 3} width={step - 4} height={3} fill="none" stroke="#54442f" strokeDasharray="3 2" strokeWidth="1" />
          ) : (
            <rect key={h} x={i * step + 2} y={base - bh} width={step - 4} height={bh} rx="1.5" fill={h === busiest && anyVoice ? "#3f7a4f" : "#54442f"} />
          );
        })}
        <line x1="0" x2={W} y1={base + 0.5} y2={base + 0.5} stroke="#2a2118" strokeWidth="1.5" />
        {status.slots.map((s) => {
          const [hh, mm] = s.slot.split(":").map(Number);
          const sx = x(hh + mm / 60);
          if (sx < 0 || sx > W) return null;
          const fill = s.state === "taken" ? "#3f7a4f" : s.state === "missed" ? "#b24a33" : s.state === "due" ? "#e5b94b" : "none";
          return <circle key={`${s.medId}${s.slot}`} cx={Math.min(W - 7, Math.max(7, sx))} cy={14} r="6" fill={fill} stroke="#2a2118" strokeWidth="1.5" />;
        })}
        {nowX !== null && (
          <g>
            <line x1={nowX} x2={nowX} y1="4" y2={base + 6} stroke="#b24a33" strokeWidth="2" />
          </g>
        )}
        {labels.map((h) => (
          <text key={h} x={Math.min(W - 14, x(h) + 2)} y={H - 4}>
            {h}
          </text>
        ))}
      </svg>
      <p className="note">
        {anyVoice ? `Busiest around ${busiest}:00.` : "No talking counted in the kitchen yet."} Dots are doses{nowX !== null ? "; the red line is now." : "."}
      </p>
    </section>
  );
}

/* ---------------------------------------------------------------- medicines */

export function MedsCard({ data }: { data: HouseState }) {
  const { status } = data;
  return (
    <section className="ticket side-card" aria-labelledby="meds-title">
      <h2 id="meds-title">Medicines today</h2>
      {status.slots.length === 0 ? (
        <p className="note">
          No medicines yet. <a href="#meds-editor">Add them</a>.
        </p>
      ) : (
        <ul className="meds">
          {status.slots.map((s) => (
            <li key={`${s.medId}${s.slot}`}>
              <time>{slotLabel(s.slot)}</time>
              <span>{s.medName}</span>
              <span className={`tag tag-${s.state}`}>
                {s.state === "taken" && <Icon name="tick" size={14} className="" />}
                {s.state === "taken" ? "Taken" : s.state === "missed" ? "Not taken" : s.state === "due" ? "Due" : "Later"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
