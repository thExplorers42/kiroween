"use client";
import { sitterStamp, twinStamp } from "@/lib/labels";
import s from "./guess.module.css";

type Props = {
  answers: [string, string];
  /** Unknown until revealed. */
  humanIndex?: 0 | 1;
  guess?: 0 | 1;
  onGuess?: (i: 0 | 1) => void;
  humanName: string;
  disabled?: boolean;
  /** Which organ wrote the twin answer, shown on the plate label. */
  twinBy?: string;
  /** Override the verdict line (e.g. the host's perspective). null hides it. */
  verdict?: string | null;
  /** Who made the pick, for the label under it ("your pick" by default). */
  pickedBy?: string;
};

/**
 * Two answers, one human, one twin. They arrive as a double exposure that separates
 * into two cards. After the guess the twin's card develops into a cyanotype print.
 */
export function Guess({ answers, humanIndex, guess, onGuess, humanName, disabled, twinBy, verdict, pickedBy }: Props) {
  const revealed = humanIndex !== undefined && guess !== undefined;
  const correct = revealed && guess === humanIndex;

  return (
    <div className={`${s.wrap} ${revealed ? s.revealed : ""}`}>
      <div className={s.pair}>
        {answers.map((a, i) => {
          const isHuman = revealed && humanIndex === i;
          const isTwin = revealed && humanIndex !== i;
          const picked = guess === i;
          return (
            <button
              key={i}
              className={`${s.answer} ${i === 1 ? s.second : s.first} ${picked ? s.picked : ""} ${isTwin ? s.twin : ""} ${isHuman ? s.human : ""}`}
              onClick={() => onGuess?.(i as 0 | 1)}
              disabled={disabled || revealed || !onGuess}
              aria-label={revealed ? `${isHuman ? `${humanName}, the real one` : "The twin"}${picked ? ", your pick" : ""}: ${a}` : `Answer ${i === 0 ? "A" : "B"}: ${a}. Pick as the real ${humanName}.`}
              aria-pressed={picked}
            >
              <span className={s.letter} aria-hidden>{i === 0 ? "A" : "B"}</span>
              <span className={s.text} dir="auto">
                {a}
                {isTwin && <span className={s.ghost} aria-hidden>{a}</span>}
              </span>
              {revealed && (
                <span className={s.stampRow} aria-hidden>
                  <span className={`${s.stamp} ${isTwin ? s.stampTwin : ""}`}>
                    {isTwin ? twinStamp(twinBy) : sitterStamp(humanName)}
                  </span>
                  {picked && <span className={s.yours}>{pickedBy ? `${pickedBy}\u2019s pick` : "your pick"}</span>}
                </span>
              )}
              {!revealed && onGuess && !disabled && <span className={s.pick} aria-hidden>tap if this is the real one</span>}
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
