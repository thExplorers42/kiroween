"use client";
/**
 * The resurrected answering machine + kitchen radio. Purely presentational: the device page owns
 * all behaviour and passes state in. Elder-UX rules: one big primary button, 64px+ targets,
 * every spoken line also shown as text, motion off under prefers-reduced-motion.
 */
import { SPIRITS } from "@/lib/spirits";
import { SpiritCut } from "@/components/paper/SpiritCut";
import { LANGS, type Lang } from "@/lib/types";

export type Phase = "asleep" | "idle" | "listening" | "thinking" | "speaking";

export interface MachineProps {
  lang: Lang;
  phase: Phase;
  clock: string;
  lcdLine: string;
  caption: string;
  captionLabel?: string;
  unplayed: number;
  dueLabel: string | null;
  /** A family knock waits for an answer: the big button says "I am fine". */
  knocking: boolean;
  knockHint: string;
  nextLabel: string;
  roomLevel: number;
  roomActive: boolean;
  micOn: boolean;
  labels: {
    talk: string;
    talkHint: string;
    listening: string;
    thinking: string;
    speaking: string;
    tookIt: string;
    iAmFine: string;
    tookItHint: string;
    messages: string;
    stop: string;
    tuneHint: string;
  };
  onTune: (lang: Lang) => void;
  onBig: () => void;
  onTalk: () => void;
  onMessages: () => void;
  onStop: () => void;
}

function Reel({ side }: { side: "l" | "r" }) {
  return (
    <svg className={`reel reel-${side}`} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" className="reel-tape" />
      <circle cx="50" cy="50" r="30" className="reel-hub" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <rect key={a} x="47" y="22" width="6" height="14" rx="2" className="reel-spoke" transform={`rotate(${a} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="9" className="reel-axle" />
    </svg>
  );
}

export function Machine(p: MachineProps) {
  const due = Boolean(p.dueLabel);
  const busy = p.phase === "speaking" || p.phase === "thinking";
  // Label priority: listening, thinking, knocking, due, talk.
  const bigLabel =
    p.phase === "listening"
      ? p.labels.listening
      : p.phase === "thinking"
        ? p.labels.thinking
        : p.knocking
          ? p.labels.iAmFine
          : due
            ? p.labels.tookIt
            : p.labels.talk;
  const bigHint =
    p.phase === "listening" ? p.labels.talkHint : p.knocking ? p.knockHint : due ? p.dueLabel! : p.nextLabel;
  const bigKind = p.knocking && p.phase !== "listening" ? "big-fine" : due ? "big-took" : "big-talk";
  const idx = LANGS.indexOf(p.lang);

  return (
    <div className={`machine phase-${p.phase} ${due ? "is-due" : ""} ${p.knocking ? "is-knocking" : ""}`} data-lang={p.lang}>
      <div className="machine-top">
        <span className="brand">
          <span className="brand-cut" aria-hidden="true">
            <SpiritCut lang={p.lang} />
          </span>
          {SPIRITS[p.lang].name}
        </span>
        <span className={`mic-state ${p.micOn ? "on" : "off"}`} aria-hidden="true" title={p.micOn ? "Listening for life" : "Microphone off"}>
          <span className="vu">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} style={{ opacity: p.micOn && p.roomLevel * 5 > i ? 1 : 0.18 }} />
            ))}
          </span>
        </span>
      </div>

      {/* Radio dial: each station is a language with its own spirit */}
      <div className="dial" role="radiogroup" aria-label={p.labels.tuneHint}>
        <div className="dial-scale" aria-hidden="true">
          {Array.from({ length: 41 }).map((_, i) => (
            <i key={i} className={i % 5 === 0 ? "major" : ""} />
          ))}
        </div>
        <div className="dial-needle" style={{ left: `${12.5 + idx * 25}%` }} aria-hidden="true" />
        <div className="dial-stations">
          {LANGS.map((l) => (
            <button
              key={l}
              role="radio"
              aria-checked={p.lang === l}
              className={`station ${p.lang === l ? "on" : ""}`}
              onClick={() => p.onTune(l)}
              lang={l}
            >
              <span className="freq">{SPIRITS[l].frequency}</span>
              <span className="station-name">{SPIRITS[l].station}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="face">
        <div className="tape-window" aria-hidden="true">
          <Reel side="l" />
          <div className="spirit-eyes">
            <i />
            <i />
          </div>
          <Reel side="r" />
          <div className="tape-strand" />
        </div>
        <div className="lcd" aria-hidden="true">
          <span className="lcd-time">{p.clock}</span>
          <span className="lcd-line">{p.lcdLine}</span>
        </div>
      </div>

      <p className="caption" aria-live="polite">
        {p.captionLabel && <span className="caption-label">{p.captionLabel}</span>}
        {p.caption}
      </p>

      <div className="controls">
        <button
          className={`msg-btn ${p.unplayed > 0 ? "has" : ""}`}
          onClick={p.onMessages}
          disabled={busy && p.phase !== "speaking"}
          aria-label={`${p.labels.messages}${p.unplayed ? `: ${p.unplayed}` : ""}`}
        >
          <span className="led" aria-hidden="true" />
          <span className="msg-label">{p.labels.messages}</span>
          {p.unplayed > 0 && <span className="msg-count">{p.unplayed}</span>}
        </button>

        <button
          className={`big ${bigKind} ${p.phase === "listening" ? "big-listening" : ""}`}
          onClick={p.onBig}
          disabled={p.phase === "thinking"}
        >
          <span className="big-ring" aria-hidden="true" />
          <span className="big-label">{bigLabel}</span>
          <span className="big-hint">{bigHint}</span>
        </button>

        {p.phase === "speaking" ? (
          <button className="side-btn" onClick={p.onStop}>
            <span className="side-icon stop" aria-hidden="true" />
            {p.labels.stop}
          </button>
        ) : (
          <button className="side-btn" onClick={p.onTalk} disabled={!due || busy} aria-hidden={!due} tabIndex={due ? 0 : -1}>
            <span className="side-icon mic" aria-hidden="true" />
            {p.labels.talk}
          </button>
        )}
      </div>

      <div className="grille" aria-hidden="true" />
    </div>
  );
}
