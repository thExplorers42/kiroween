"use client";
import { useEffect, useState } from "react";

export type HauntTier = "full" | "calm" | "off";

/** Reads the haunt tier from <html data-haunt>, falling back to the user's motion and contrast settings. */
export function useHauntTier(): HauntTier {
  const [tier, setTier] = useState<HauntTier>("calm");
  useEffect(() => {
    const read = () => {
      const d = document.documentElement.dataset.haunt as HauntTier | undefined;
      if (d === "full" || d === "calm" || d === "off") return setTier(d);
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia("(prefers-contrast: more)").matches;
      setTier(reduce ? "off" : "full");
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-haunt"] });
    return () => mo.disconnect();
  }, []);
  return tier;
}
