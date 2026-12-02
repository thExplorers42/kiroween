"use client";

import { useEffect, useState } from "react";

export type HauntTier = "full" | "calm" | "off";

export const HAUNT_KEY = "hs:haunt";
const TIERS: { id: HauntTier; label: string }[] = [
  { id: "full", label: "Full" },
  { id: "calm", label: "Calm" },
  { id: "off", label: "Off" },
];

const isTier = (v: unknown): v is HauntTier => v === "full" || v === "calm" || v === "off";

/**
 * Effects tier control (haunted-ui section 3). The tier lives on `<html data-haunt>`; the inline script in
 * `app/layout.tsx` sets it before first paint (stored choice, else off for reduced motion, more contrast or a
 * low-power device, else full). This component only reads that attribute and changes it.
 */
export interface HauntLabels {
  title: string;
  full: string;
  calm: string;
  off: string;
}

/** On the elder's device the control is called "Movement" in their language: no haunting words in the kitchen. */
export function HauntToggle({ variant = "family", labels }: { variant?: "family" | "device"; labels?: HauntLabels }) {
  const [tier, setTier] = useState<HauntTier | null>(null);

  useEffect(() => {
    const cur = document.documentElement.dataset.haunt;
    setTier(isTier(cur) ? cur : "full");
  }, []);

  const choose = (next: HauntTier) => {
    document.documentElement.dataset.haunt = next;
    setTier(next);
    try {
      localStorage.setItem(HAUNT_KEY, next);
    } catch {
      /* private mode or storage blocked: the choice lasts until the page closes */
    }
  };

  const labelId = `haunt-label-${variant}`;
  return (
    <div className={`haunt haunt-${variant}`} role="group" aria-labelledby={labelId}>
      <span className="haunt-label" id={labelId}>
        {labels?.title ?? "Haunt"}
      </span>
      <div className="haunt-seg">
        {TIERS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="haunt-opt"
            aria-pressed={tier === t.id}
            onClick={() => choose(t.id)}
          >
            {labels ? labels[t.id] : t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
