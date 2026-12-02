"use client";
import { useEffect, useState } from "react";
import { Voiceprint } from "./Voiceprint";
import s from "./round.module.css";

const AV_COLORS = ["#2f5bff", "#e0531f", "#12804a", "#7c3aed", "#b8336a", "#0e7490"];

/** Avatar: Sam has a photo; everyone else gets a coloured initial. */
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const n = (name || "?").trim();
  if (n.toLowerCase() === "sam") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src="/img/sam.webp" alt="" className="avatar" width={size} height={size} style={{ width: size, height: size }} />;
  }
  const c = AV_COLORS[[...n].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV_COLORS.length];
  return <span className="avatar" aria-hidden style={{ background: c, width: size, height: size, fontSize: size * 0.45 }}>{n[0]?.toUpperCase()}</span>;
}

export function Asked({ asker, name }: { asker: string; name: string }) {
  return (
    <div className={s.asked}>
      <Avatar name={asker} />
      <span><strong>{asker}</strong> asked {name}</span>
    </div>
  );
}

/** One bar per round: black = found the human, blue = fooled by the twin, grey = not played. */
export function Progress({ results, total }: { results: boolean[]; total: number }) {
  return (
    <div className={s.prog} role="img" aria-label={`Round ${Math.min(total, results.length + 1)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < results.length ? (results[i] ? s.fooled : s.found) : i === results.length ? s.now : ""} />
      ))}
    </div>
  );
}

type Reveal = { humanIndex: 0 | 1; guess: 0 | 1; match?: [number, number] };

type PairProps = {
  answers: [string, string];
  humanName: string;
  onGuess?: (i: 0 | 1) => void;
  reveal?: Reveal;
  /** Label for the pick tag after reveal: "Your pick" or "Sam's pick". */
  pickedBy?: string;
  /** Read-only, unrevealed (the host watching a friend decide). */
  watching?: boolean;
};

/** The two answers. Before the guess: A and B, one button each. After: who wrote which, and how close the twin got. */
export function Pair({ answers, humanName, onGuess, reveal, pickedBy = "Your pick", watching }: PairProps) {
  return (
    <div className={s.pair}>
      {answers.map((a, i) => {
        const idx = i as 0 | 1;
        const isHuman = reveal ? reveal.humanIndex === idx : false;
        const picked = reveal ? reveal.guess === idx : false;
        const m = reveal?.match?.[idx];
        return (
          <div key={i} className={`${s.ans} ${reveal ? (isHuman ? s.human : s.twin) : ""} ${picked ? s.picked : ""}`} style={{ animationDelay: `${i * 90}ms` }}>
            <div className={s.ansTop}>
              {reveal ? (
                <span className={`${s.who} ${isHuman ? s.whoHuman : s.whoTwin}`}>{isHuman ? humanName : "Twin"}</span>
              ) : (
                <span className={s.k} aria-hidden>{i === 0 ? "A" : "B"}</span>
              )}
              {reveal && picked && <span className={s.pickTag}>{pickedBy}</span>}
            </div>
            <p className={s.text} dir="auto">{a}</p>
            {reveal ? (
              <div className={s.ansFoot}>
                <Voiceprint text={a} size={44} color={isHuman ? "var(--ink)" : "var(--twin)"} />
                {typeof m === "number" && <span className={s.match}>{isHuman ? "Style match" : "Forgery match"} <b>{m}%</b></span>}
              </div>
            ) : watching ? null : (
              <button className="btn dark" onClick={() => onGuess?.(idx)} disabled={!onGuess} aria-label={`This is ${humanName}: answer ${i === 0 ? "A" : "B"}`}>
                This is {humanName}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Both are typing. One of them is not a person. */
export function BothTyping({ name, note }: { name: string; note?: string }) {
  return (
    <div className={s.pair} aria-live="polite">
      {["A", "B"].map((k) => (
        <div key={k} className={`${s.ans} ${s.waiting}`}>
          <span className={s.k} aria-hidden>{k}</span>
          <span className="typing" aria-hidden><span /><span /><span /></span>
        </div>
      ))}
      <p className={s.whisper}>{note ?? `${name} and the twin are both typing.`}</p>
    </div>
  );
}

type VerdictProps = {
  fooled: boolean;
  /** Who guessed: "You" or a friend's name. */
  picker: string;
  humanName: string;
  /** Twin's style match, if known. */
  twinMatch?: number;
  /** Demo twin: show Alex's photo, where the double develops. Otherwise the double-exposure print. */
  photo?: boolean;
  print?: Record<string, number> | null;
  twinText?: string;
};

/** "an 86%", "a 74%", "an 11%". */
const aOrAn = (n: number) => (/^(8|11|18)/.test(String(n)) && !(n >= 19 && n <= 79) ? "An" : "A");

export function Verdict({ fooled, picker, humanName, twinMatch, photo, print, twinText }: VerdictProps) {
  const you = picker === "You";
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShown(true), 60); return () => clearTimeout(t); }, []);
  const head = fooled ? (
    <>{picker} picked <em>the twin.</em></>
  ) : (
    <>{picker} found the real {humanName}.</>
  );
  const texts = humanName === "you" ? "text" : "texts";
  const sub = fooled
    ? typeof twinMatch === "number"
      ? `The twin was ${aOrAn(twinMatch).toLowerCase()} ${twinMatch}% match for how ${humanName} ${texts}. ${you ? "You" : "They"} trusted the copy.`
      : `${you ? "You" : "They"} trusted the copy.`
    : typeof twinMatch === "number"
      ? `The twin was ${aOrAn(twinMatch).toLowerCase()} ${twinMatch}% match for how ${humanName} ${texts}. ${you ? "You" : "They"} saw through it.`
      : `The twin didn't pass. This time.`;
  return (
    <div className={`${s.verdict} ${fooled ? s.vFooled : s.vFound}`} role="status">
      {photo ? (
        <figure className={`${s.photo} ${shown ? s.shown : ""} ${fooled ? s.photoFooled : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/alexdouble.webp" alt={`${humanName} at a party, and a see-through double standing behind them`} width={800} height={800} />
          <span className={s.veil} aria-hidden />
          <figcaption>{fooled ? `${picker === "You" ? "You" : picker} picked this one` : "Caught it"}</figcaption>
        </figure>
      ) : (
        <div className={`${s.prints} ${shown ? s.shown : ""}`} aria-hidden>
          {print ? <Voiceprint features={print} size={150} weight={1} twin={print} /> : twinText ? <Voiceprint text={twinText} size={150} color="var(--twin)" /> : null}
        </div>
      )}
      <div className={s.vText}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.clay} src={fooled ? "/img/clay-fooled.webp" : "/img/clay-found.webp"} alt="" width={72} height={72} />
        <h2 className={s.vHead}>{head}</h2>
        <p className={s.vSub}>{sub}</p>
      </div>
    </div>
  );
}
