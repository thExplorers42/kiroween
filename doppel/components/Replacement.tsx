"use client";
import Link from "next/link";
import { STAGES } from "@/lib/replacement";
import { useHydrated, useReplacement } from "@/lib/store";
import s from "./replacement.module.css";

/** Small header readout. */
export function ReplacementChip() {
  const ready = useHydrated();
  const r = useReplacement();
  if (!ready) return null;
  return (
    <Link href="/anatomy#replacement" className={s.chip} aria-label={`Replacement meter ${r.value} percent, stage ${r.stage.name}`}>
      <span className="label">replaced</span>
      <span className={s.chipNum}>{r.value}%</span>
    </Link>
  );
}

/** Full card: the arc from drafting to replaced. */
export function ReplacementCard({ name }: { name: string }) {
  const r = useReplacement();
  const idx = STAGES.findIndex((x) => x.name === r.stage.name);
  return (
    <section id="replacement" className={`card ${r.value >= 60 ? "phos" : ""} ${s.card}`} aria-labelledby="rep-h">
      <div className="card-head">
        <span id="rep-h" className="label phos">Replacement meter</span>
        <span className="label">across all sessions</span>
      </div>
      <div className={s.row}>
        <span className={s.num}>{r.value}<span>%</span></span>
        <div style={{ minWidth: 0 }}>
          <div className={s.stage}>{r.stage.name}</div>
          <div className="small muted">{r.stage.line}</div>
        </div>
      </div>
      <ol className={s.arc} aria-label="Stages">
        {STAGES.slice(1).map((st, i) => (
          <li key={st.name} className={`${s.step} ${i + 1 <= idx ? s.on : ""} ${i + 1 === idx ? s.now : ""}`}>
            <span className={s.bar} />
            <span className={s.stepName}>{st.name}</span>
          </li>
        ))}
      </ol>
      <ul className={s.parts}>
        {r.parts.map((p) => (
          <li key={p.label}>
            <span className="small">{p.label}</span>
            <span className="label">{Math.round(p.value * p.weight)}/{p.weight}</span>
          </li>
        ))}
      </ul>
      <p className="small muted" style={{ margin: 0 }}>
        It climbs as {name}&rsquo;s twin does more of the talking: drafts you use, replies it sends, and rounds where friends pick it as you.
      </p>
    </section>
  );
}
