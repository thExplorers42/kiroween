"use client";
// A cabinet-card spirit photograph. The sitter is you; the faint cyanotype double is the twin.
// Haunt layer with meaning: `presence` (the replacement meter, 0..100) moves the double
// closer and makes it more solid, until it stands exactly where you sit.
import { useHaunt } from "@/lib/haunt";
import s from "./spirit.module.css";

type Props = {
  presence: number;
  /** Caption under the card, e.g. the sitter's name. */
  caption?: string;
  size?: "md" | "lg";
  /** Use the finished spirit print (landing) instead of the live double. */
  print?: boolean;
};

export function SpiritPortrait({ presence, caption, size = "md", print }: Props) {
  const tier = useHaunt();
  const c = Math.max(0, Math.min(100, presence)) / 100;
  const offset = (1 - c) * 16; // % of width: far away at 0, aligned at 100
  const opacity = 0.16 + c * 0.5;
  // Past 85% the double stops standing behind you: it takes the seat, and you fade.
  const replaced = presence >= 85;
  return (
    <figure className={`${s.card} ${size === "lg" ? s.lg : ""} ${replaced && !print ? s.replaced : ""}`} data-tier={tier}>
      <div className={s.mount}>
        <div className={s.photo}>
          {print ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/specimen/spirit.jpg" alt="A spirit photograph: a young sitter in a carved chair, and behind them a faint double of the same face." className={s.img} />
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/specimen/sitter.jpg" alt={`A sitter in a carved chair. Behind them, a faint blue double of the same person, ${Math.round(presence)}% present.`} className={s.img} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/specimen/sitter.jpg"
                alt=""
                aria-hidden
                className={`${s.img} ${s.double}`}
                style={{ opacity, transform: `translate3d(${offset}%, ${-offset * 0.35}%, 0) scale(${1 + (1 - c) * 0.03})` }}
              />
            </>
          )}
          <span className={s.burn} aria-hidden />
        </div>
      </div>
      {caption && <figcaption className={s.cap}>{caption}</figcaption>}
    </figure>
  );
}
