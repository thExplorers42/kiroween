"use client";
/**
 * The kitchen tablet, in the Paper day look. Purely presentational: components/machine/Device.tsx owns all behaviour.
 * Elder-UX rules: one huge button that always says what it does, every spoken line also shown as text, light paper
 * background, 24px+ text, nothing to learn.
 */
import type { ElderView } from "@/lib/elder";
import type { DoseSlot } from "@/lib/types";
import { Spirit } from "@/components/paper/Spirit";
import { Icon } from "@/components/paper/Icons";

export type Phase = "asleep" | "idle" | "listening" | "thinking" | "speaking";

export interface ElderLabels {
  wakeTitle: string;
  wakeHint: string;
  talk: string;
  talkHint: string;
  listening: string;
  thinking: string;
  tookIt: string;
  iAmFine: string;
  messages: string;
  noMessages: string;
  stop: string;
  today: string;
  slotTaken: string;
  slotDue: string;
  slotMissed: string;
  slotLater: string;
  noMeds: string;
}

export interface ElderScreenProps {
  view: ElderView;
  phase: Phase;
  name: string;
  clock: string;
  dateLine: string;
  /** What the spirit is saying now, or the resting line. */
  caption: string;
  captionLabel?: string;
  /** Under the big button: the medicine name, who is knocking, or the talk hint. */
  bigHint: string;
  slots: DoseSlot[];
  unplayed: number;
  labels: ElderLabels;
  waking: boolean;
  onWake: () => void;
  onBig: () => void;
  onMessages: () => void;
  onStop: () => void;
  footer?: React.ReactNode;
  banner?: React.ReactNode;
}

export function ElderScreen(p: ElderScreenProps) {
  const { view, phase, labels: L } = p;
  const asleep = view.scene === "asleep" || view.scene === "waking";

  if (asleep) {
    return (
      <main className={`elder elder-wake${p.waking ? " is-waking" : ""}`}>
        <div className="wake-plate" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wake-dusk" src="/paper/house-dusk.webp" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wake-day" src="/paper/house-day.webp" alt="" />
        </div>
        <div className="wake-card ticket">
          <p className="elder-clock" aria-hidden="true">
            {p.clock}
          </p>
          <h1 className="wake-name">{p.name}</h1>
          {p.banner}
          <button type="button" className="big big-ink wake-btn" onClick={p.onWake} disabled={p.waking} autoFocus>
            <span className="big-label">{L.wakeTitle}</span>
          </button>
          <p className="wake-hint">{p.bigHint || L.wakeHint}</p>
        </div>
      </main>
    );
  }

  const bigLabel =
    phase === "listening"
      ? L.stop
      : phase === "thinking"
        ? L.thinking
        : view.big === "fine"
          ? L.iAmFine
          : view.big === "took"
            ? L.tookIt
            : L.talk;
  const bigTone = phase === "listening" ? "coral" : view.tone;
  const bigIcon = phase === "listening" ? "stop" : view.big === "talk" ? "mic" : "tick";
  const speaking = phase === "speaking";

  return (
    <main className={`elder elder-${view.scene}`}>
      <header className="elder-top">
        <div>
          <p className="elder-name">{p.name}</p>
          <p className="elder-date">{p.dateLine}</p>
        </div>
        <p className="elder-clock">{p.clock}</p>
      </header>
      {p.banner}

      <section className={`ticket spirit-card plate-${view.plate}`} aria-live="polite">
        <Spirit pose={view.pose} mood={view.mood} speaking={speaking} className="spirit-big" />
        <div className="bubble">
          {p.captionLabel && <p className="bubble-who">{p.captionLabel}</p>}
          <p className="bubble-text">{p.caption}</p>
        </div>
      </section>

      <div className="elder-actions">
        <button
          type="button"
          className={`big big-${bigTone}${view.big !== "talk" && phase === "idle" ? " is-asking" : ""}`}
          onClick={p.onBig}
          disabled={phase === "thinking"}
        >
          <Icon name={bigIcon} size={44} className="big-icon" />
          <span className="big-label">{bigLabel}</span>
          {p.bigHint && phase !== "listening" && <span className="big-hint">{p.bigHint}</span>}
        </button>
        <div className={`elder-row${speaking ? " two" : ""}`}>
          <button type="button" className={`mid ${p.unplayed > 0 ? "mid-butter has-new" : "mid-card"}`} onClick={p.onMessages}>
            <Icon name="play" size={30} className="mid-icon" />
            {L.messages}
            {p.unplayed > 0 && <span className="mid-count">{p.unplayed}</span>}
          </button>
          {speaking && (
            <button type="button" className="mid mid-card" onClick={p.onStop}>
              <Icon name="stop" size={30} className="mid-icon" />
              {L.stop}
            </button>
          )}
        </div>
      </div>

      <section className="ticket elder-today" aria-labelledby="today-title">
        <h2 id="today-title">{L.today}</h2>
        {p.slots.length === 0 ? (
          <p className="today-empty">{L.noMeds}</p>
        ) : (
          <ul>
            {p.slots.map((s) => (
              <li key={`${s.medId}${s.slot}`} className={`dose dose-${s.state}`}>
                <time>{s.slot}</time>
                <span className="dose-name">{s.medName}</span>
                <span className="dose-state">
                  {s.state === "taken" && <Icon name="tick" size={22} className="" />}
                  {s.state === "taken" ? L.slotTaken : s.state === "missed" ? L.slotMissed : s.state === "due" ? L.slotDue : L.slotLater}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {p.footer}
    </main>
  );
}
