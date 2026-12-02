"use client";
import { useEffect, useState } from "react";
import { Machine } from "@/components/machine/Machine";
import { t } from "@/lib/i18n";
import { SPIRITS } from "@/lib/spirits";
import { LANGS, type Lang } from "@/lib/types";
import "@/app/home/home.css";

/** A non-interactive machine that tunes through the four stations, for the landing page. */
export function HeroMachine() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % (LANGS.length * 2)), 3600);
    return () => clearInterval(id);
  }, []);
  const lang: Lang = LANGS[Math.floor(i / 2) % LANGS.length];
  const due = i % 2 === 1;
  const d = t(lang);
  const noop = () => {};
  return (
    <div className="hero-device" inert aria-hidden="true">
      <Machine
        lang={lang}
        phase="speaking"
        clock={due ? "13:00" : "08:02"}
        lcdLine={due ? `${SPIRITS[lang].frequency} FM` : "MSG 1"}
        caption={due ? d.remind("Asha", "Metformin") : d.greetMorning("Asha")}
        unplayed={due ? 0 : 1}
        dueLabel={due ? d.dueNow("Metformin") : null}
        knocking={false}
        knockHint=""
        nextLabel={d.nextDose("Metformin", "13:00")}
        roomLevel={0.5}
        roomActive
        micOn
        labels={{
          talk: d.talk,
          talkHint: d.talkHint,
          listening: d.listening,
          thinking: d.thinking,
          speaking: d.speaking,
          tookIt: d.tookIt,
          iAmFine: d.iAmFine,
          tookItHint: d.tookItHint,
          messages: d.messages,
          stop: d.stop,
          tuneHint: d.tuneHint,
        }}
        onTune={noop}
        onBig={noop}
        onTalk={noop}
        onMessages={noop}
        onStop={noop}
      />
    </div>
  );
}
