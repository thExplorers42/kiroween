"use client";
import { useRef, useSyncExternalStore } from "react";
import { nextHaunt, prefersLessMotion, setHaunt, subscribe, useHaunt, type Haunt } from "@/lib/haunt";
import s from "./haunt.module.css";

const OPTIONS: { value: Haunt; line: string }[] = [
  { value: "full", line: "The double moves closer as it learns you, and the reveal separates the exposure" },
  { value: "calm", line: "The double stays still, and changes are simple fades" },
  { value: "off", line: "No motion at all" },
];

const NOTE = "Your browser asks for less motion. Doppel keeps ambient motion off either way.";

export function HauntToggle() {
  const active = useHaunt();
  const less = useSyncExternalStore(subscribe, prefersLessMotion, () => false);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  function onKeyDown(e: React.KeyboardEvent, current: Haunt) {
    const next = nextHaunt(current, e.key);
    if (next === current) return;
    e.preventDefault();
    setHaunt(next);
    refs.current[next]?.focus();
  }

  return (
    <div>
      <div className={s.group} role="radiogroup" aria-label="Haunt: full / calm / off">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            ref={(el) => { refs.current[o.value] = el; }}
            type="button"
            role="radio"
            aria-checked={active === o.value}
            tabIndex={active === o.value ? 0 : -1}
            className={s.option}
            onClick={() => setHaunt(o.value)}
            onKeyDown={(e) => onKeyDown(e, o.value)}
          >
            <span className={s.name}>{o.value}</span>
            <span className={s.line}>{o.line}</span>
          </button>
        ))}
      </div>
      {less && active !== "off" ? <p className={s.note} role="status">{NOTE}</p> : null}
    </div>
  );
}
