"use client";
import { useEffect, useState } from "react";
import s from "./guess.module.css";

type Props = {
  answers: [string, string];
  /** Unknown until revealed. */
  humanIndex?: 0 | 1;
  guess?: 0 | 1;
  onGuess?: (i: 0 | 1) => void;
  humanName: string;
  disabled?: boolean;
  /** Which organ wrote the twin answer, shown on the stamp. */
  twinBy?: string;
  /** Override the verdict line (e.g. the host's perspective). null hides it. */
  verdict?: string | null;
};

/** Two answers, one human, one twin. After the guess: a found-footage split reveal. */
export function Guess({ answers, humanIndex, guess, onGuess, humanName, disabled, twinBy = "gpt-5.4-mini", verdict }: Props) {
  const revealed = humanIndex !== undefined && guess !== undefined;
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!revealed) return;
    const start = Date.now();
    const id = setInterval(() => setT(Date.now() - start), 250);
    return () => clearInterval(id);
  }, [revealed]);
  const correct = revealed && guess === humanIndex;

  return (
    <div className={`${s.wrap} ${revealed ? s.revealed : ""}`}>
      {revealed && (
        <div className={s.hud} aria-hidden>
          <span><span className={s.rec} /> REC</span>
          <span>CH-2 · 00:{String(Math.floor(t / 1000) % 60).padStart(2, "0")}:{String(Math.floor((t % 1000) / 1000 * 30)).padStart(2, "0")}</span>
        </div>
      )}
      <div className={s.pair}>
        {answers.map((a, i) => {
          const isHuman = revealed && humanIndex === i;
          const isTwin = revealed && humanIndex !== i;
          const picked = guess === i;
          return (
            <button
              key={i}
              className={`${s.answer} ${picked ? s.picked : ""} ${isTwin ? s.twin : ""} ${isHuman ? s.human : ""}`}
              onClick={() => onGuess?.(i as 0 | 1)}
              disabled={disabled || revealed || !onGuess}
              aria-label={revealed ? `${isHuman ? humanName : "Twin"}: ${a}` : `Answer ${i === 0 ? "A" : "B"}: ${a}. Pick as the real ${humanName}.`}
              aria-pressed={picked}
            >
              <span className={s.letter}>{i === 0 ? "A" : "B"}</span>
              <span className={s.text} data-text={a}>{a}</span>
              {revealed && (
                <span className={`${s.stamp} ${isTwin ? s.stampTwin : ""}`}>
                  {isTwin ? `TWIN · ${twinBy}` : `HUMAN · ${humanName}`}
                </span>
              )}
              {!revealed && onGuess && !disabled && <span className={s.pick}>this is {humanName}</span>}
            </button>
          );
        })}
      </div>
      {revealed && verdict !== null && (
        <p className={`${s.verdict} ${correct ? "" : s.fooled}`} role="status">
          {verdict ?? (correct ? `You found the real ${humanName}.` : `Fooled. You picked the twin.`)}
        </p>
      )}
    </div>
  );
}
