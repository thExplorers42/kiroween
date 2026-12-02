"use client";

import { useEffect, useRef, useState } from "react";
import type { HouseState } from "@/lib/house";
import { RuleSentences, type Rules } from "./RuleSentences";
import { patchHouse } from "./useHouse";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

function rulesOf(h: HouseState["house"]): Rules {
  return { quietHours: h.quietHours, wakeHour: h.wakeHour, sleepHour: h.sleepHour, graceMin: h.graceMin, knockTimeoutMin: h.knockTimeoutMin };
}
const same = (a: Rules, b: Rules) =>
  a.quietHours === b.quietHours && a.wakeHour === b.wakeHour && a.sleepHour === b.sleepHour && a.graceMin === b.graceMin && a.knockTimeoutMin === b.knockTimeoutMin;

/** Alert rules as plain sentences. Each change saves on its own after a short pause. */
export function AlertRules({ data, onSaved }: { data: HouseState; onSaved: (s: HouseState) => void }) {
  const server = rulesOf(data.house);
  const [draft, setDraft] = useState<Rules>(server);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const code = data.house.id;

  // Follow the server when nothing local is pending.
  useEffect(() => {
    if (!dirty.current) setDraft(server);
  }, [server.quietHours, server.wakeHour, server.sleepHour, server.graceMin, server.knockTimeoutMin]);

  useEffect(() => {
    if (save.kind !== "saved") return;
    const t = setTimeout(() => setSave({ kind: "idle" }), 2500);
    return () => clearTimeout(t);
  }, [save]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const change = (next: Rules) => {
    setDraft(next);
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setSave({ kind: "saving" });
      try {
        const fresh = await patchHouse(code, { ...next });
        dirty.current = false;
        if (!same(rulesOf(fresh.house), next)) setDraft(rulesOf(fresh.house));
        onSaved(fresh);
        setSave({ kind: "saved" });
      } catch (err) {
        setSave({ kind: "error", message: err instanceof Error ? err.message : "Could not save." });
      }
    }, 700);
  };

  return (
    <section className="card section" aria-labelledby="rules-title">
      <div className="section-head">
        <h2 id="rules-title">Alert rules</h2>
        <p className={`savestate savestate-${save.kind}`} role="status" aria-live="polite">
          {save.kind === "saving" ? "Saving" : save.kind === "saved" ? "Saved" : ""}
        </p>
      </div>
      <RuleSentences value={draft} onChange={change} idPrefix="rule" />
      {save.kind === "error" && (
        <p className="form-error" role="alert">
          {save.message}
        </p>
      )}
      <p className="hint">Changes save on their own. Waking hours also decide when quiet counts as unusual.</p>
    </section>
  );
}
