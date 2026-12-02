"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Twin } from "@/lib/types";
import { likeness } from "@/lib/style";
import { averageFeatures, printSummary } from "@/lib/voiceprint";
import { useStats, useTwin } from "@/lib/store";
import { Voiceprint } from "@/components/Voiceprint";
import { plural } from "@/lib/plural";
import s from "./twin.module.css";

export default function TwinPage() {
  const { ready, twin } = useTwin();
  if (!ready) return <div className="page" />;
  if (!twin || twin.demo) {
    return (
      <div className="page stack-lg" style={{ paddingTop: 32 }}>
        <h1 className="title">No twin yet.</h1>
        <p className="lede">Give it some messages you&rsquo;ve sent and it learns how you write.</p>
        <div className="row wrap">
          <Link href="/build" className="btn primary lg">Build my twin</Link>
          <Link href="/play" className="btn lg">Play against Alex&rsquo;s twin</Link>
        </div>
      </div>
    );
  }
  return <Specimen twin={twin} />;
}

function Specimen({ twin }: { twin: Twin }) {
  const p = twin.profile;
  const stats = useStats();
  const print = useMemo(() => averageFeatures(twin.samples.map((x) => x.text)), [twin]);
  const [probe, setProbe] = useState("");
  const score = probe.trim() ? likeness(probe, p) : null;

  const facts: { k: string; v: string }[] = [
    { k: "Words per message", v: p.avgWords.toFixed(p.avgWords < 10 ? 1 : 0) },
    { k: "All lowercase", v: `${Math.round(p.lowercaseRate * 100)}%` },
    { k: "Ends with a full stop", v: `${Math.round(p.periodEndRate * 100)}%` },
    { k: "Asks back", v: `${Math.round(p.questionRate * 100)}%` },
  ];
  const tells = [
    p.laughs[0] && { k: "Laughs", v: p.laughs[0].term },
    p.topEmoji[0] && { k: "Emoji", v: p.topEmoji.slice(0, 3).map((e) => e.term).join(" ") },
    p.shorthand[0] && { k: "Shorthand", v: p.shorthand.slice(0, 3).map((e) => e.term).join(", ") },
    p.signaturePhrases[0] && p.sampleCount >= 40 && { k: "Says a lot", v: `“${p.signaturePhrases[0].term}”` },
  ].filter(Boolean) as { k: string; v: string }[];

  return (
    <div className="page wide stack-lg">
      <section className={s.hero}>
        <div className={s.printWrap}>
          <div className={s.printCard}>
            <Voiceprint features={print} twin={print} size={220} weight={1} label={`${twin.name}'s voiceprint, with the twin's copy over it`} />
          </div>
          <span className={s.legend}><i className={s.lk} /> {twin.name} <i className={s.lt} /> twin</span>
        </div>
        <div className="stack">
          <h1 className="display">{twin.name}&rsquo;s <em>twin</em> is ready.</h1>
          <p className="lede">Learned from {plural(twin.samples.length, "message")}: {printSummary(print)}.</p>
          <div className={s.ctas}>
            <Link href="/friends" className="btn primary lg">Play with friends</Link>
            <Link href="/build" className="btn lg">Feed it more</Link>
          </div>
          {stats.friendGuesses > 0 && (
            <p className="muted" style={{ margin: 0 }}>Friends have picked your twin {stats.friendPickedTwin} of {stats.friendGuesses} times.</p>
          )}
        </div>
      </section>

      <section className={s.facts} aria-label="What it learned">
        {[...facts, ...tells].map((f) => (
          <div key={f.k} className={s.fact}>
            <span className={s.fv}>{f.v}</span>
            <span className="muted small">{f.k}</span>
          </div>
        ))}
      </section>

      {twin.voiceNotes && (
        <section className={`card ${s.notes}`}>
          <h2 className="label">How you write, in a sentence</h2>
          <p style={{ margin: 0 }}>{twin.voiceNotes}</p>
        </section>
      )}

      <section className={`card ${s.test}`}>
        <div className="stack" style={{ gap: 4 }}>
          <h2 className={s.testH}>Would it pass as you?</h2>
          <p className="muted" style={{ margin: 0 }}>Type a line. See how close it is to your print.</p>
        </div>
        <label htmlFor="probe" className="sr-only">A line to test</label>
        <input id="probe" className="field" value={probe} onChange={(e) => setProbe(e.target.value)} placeholder="Dear Sir, I am writing to confirm our meeting." maxLength={400} />
        {score !== null && (
          <div className={`${s.result} rise`}>
            <Voiceprint text={probe} size={72} color={score >= 70 ? "var(--ink)" : "var(--twin)"} />
            <div className="stack" style={{ gap: 2 }}>
              <span className={s.pct}>{score}%</span>
              <span className="muted">{score >= 80 ? `That's ${twin.name}.` : score >= 65 ? "Close. A friend might buy it." : "Nobody would believe that's you."}</span>
            </div>
          </div>
        )}
      </section>

      <p className="small muted" style={{ margin: 0 }}>
        Your twin lives on this device. <Link href="/settings">Your data and delete</Link>
      </p>
    </div>
  );
}
