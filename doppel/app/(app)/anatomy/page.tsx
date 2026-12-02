"use client";
import { plural } from "@/lib/plural";
import Link from "next/link";
import { useState } from "react";
import type { Ranked, Twin } from "@/lib/types";
import { likeness, likenessBreakdown } from "@/lib/style";
import { getDemoTwin } from "@/lib/client";
import { saveTwin, updateStats, useReplacement, useTwin } from "@/lib/store";
import { Meter } from "@/components/Meter";
import { ReplacementCard } from "@/components/Replacement";
import { Plate } from "@/components/Plate";
import { SpiritPortrait } from "@/components/SpiritPortrait";
import s from "./anatomy.module.css";

const BUCKETS = ["1-3", "4-7", "8-15", "16-30", "31+"];

export default function Anatomy() {
  const { ready, twin } = useTwin();
  if (!ready) return <div className="page"><p className="whisper caret">opening the specimen drawer</p></div>;
  if (!twin) return <Empty />;
  return <Specimen twin={twin} />;
}

function Empty() {
  return (
    <div className="page stack-lg">
      <div className="stack">
        <h1 className="title">No twin on the table yet.</h1>
        <p className="muted" style={{ margin: 0 }}>Feed it some of your messages and it will show you what it learned: how long you write, how you laugh, the words you overuse.</p>
      </div>
      <div className="row wrap">
        <Link href="/consent" className="btn primary">Build your twin</Link>
        <button className="btn" onClick={() => saveTwin(getDemoTwin())}>Look at Mara&rsquo;s</button>
      </div>
    </div>
  );
}

function Specimen({ twin }: { twin: Twin }) {
  const p = twin.profile;
  const rep = useReplacement();
  const [probe, setProbe] = useState("");
  const maxBucket = Math.max(1, ...p.lengthBuckets);
  const voiceCount = twin.samples.filter((x) => x.source === "voice").length;
  const chatCount = twin.samples.filter((x) => x.source === "whatsapp").length;
  const vecCount = twin.vectors ? Object.keys(twin.vectors).length : 0;
  const score = probe.trim() ? likeness(probe, p) : null;
  const parts = probe.trim() ? likenessBreakdown(probe, p) : [];

  const habits: { label: string; v: number; note: string }[] = [
    { label: "all lowercase", v: p.lowercaseRate, note: "messages with no capitals" },
    { label: "ends with a period", v: p.periodEndRate, note: "the full stop" },
    { label: "asks back", v: p.questionRate, note: "messages with a ?" },
    { label: "exclaims", v: p.exclaimRate, note: "messages with a !" },
    { label: "trails off…", v: p.ellipsisRate, note: "dot dot dot" },
    { label: "uses emoji", v: p.emojiRate, note: "at least one" },
    { label: "lowercase i", v: p.lowercaseIRate, note: "when saying i" },
  ];

  return (
    <div className="page stack-lg">
      <header className={s.head}>
        <p className="label">{twin.demo ? "Demo specimen" : "Specimen"} · {plural(p.sampleCount, "message")} · {plural(p.wordCount, "word")}</p>
        <h1 className="display" style={{ fontSize: "clamp(46px, 14vw, 84px)" }}>{twin.name}</h1>
        {twin.voiceNotes && <blockquote className={s.notes}>{twin.voiceNotes}<footer className="label">Notes by the mouth, gpt-5.4-mini</footer></blockquote>}
      </header>

      {!twin.demo && rep.value >= 85 && (
        <div className="notice" role="status" style={{ borderColor: "var(--spirit)", color: "var(--ink)" }}>
          <p style={{ margin: "0 0 8px" }}>The double has taken your seat. Your friends pick it as you, and it answers before you do.</p>
          <button className="btn sm" onClick={() => updateStats((st) => ({ ...st, draftsCopied: 0, suggested: 0, twinFirst: 0, inboxReplies: 0, inboxByTwin: 0, friendGuesses: 0, friendPickedTwin: 0 }))}>Take it back</button>
          <p className="small muted" style={{ margin: "8px 0 0" }}>Resets the replacement meter. Your twin and its drafts stay.</p>
        </div>
      )}
      <div className={s.portraitRow}>
        <SpiritPortrait presence={twin.demo ? 60 : rep.value} caption={twin.demo ? "The sitter, and the double" : rep.value >= 85 ? `${twin.name}\u2019s seat, taken` : `${twin.name}\u2019s double, ${rep.value ? `${rep.value}% present` : "barely visible"}`} />
      </div>

      {!twin.demo && <ReplacementCard name={twin.name} />}

      <Plate
        title={`Plate I. ${twin.name}\u2019s twin, dissected`}
        notes={{
          gut: `Digested ${plural(twin.samples.length - voiceCount, "typed message")}${chatCount ? `, ${chatCount} from chat exports` : ""}.`,
          ear: voiceCount ? `Heard ${plural(voiceCount, "spoken line")}.` : "Has heard nothing yet.",
          memory: vecCount ? `Holds ${plural(vecCount, "memory", "memories")}, 256 dimensions each.` : "No memories embedded; matches words instead.",
          tongue: `Measured 22 habits from ${p.sampleCount} messages.`,
        }}
      />

      <section className="card">
        <div className="card-head"><span className="label">Length · words per message</span><span className="label">±{p.stdWords.toFixed(1)}</span></div>
        <div className={s.hist}>
          {p.lengthBuckets.map((n, i) => (
            <div key={i} className={s.col}>
              <div className={s.bar} style={{ height: `${Math.max(3, (n / maxBucket) * 100)}%` }} title={plural(n, "message")} />
              <span className="sr-only">{plural(n, "message")}</span>
              <span className="label">{BUCKETS[i]}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-head"><span className="label">Habits</span><span className="label">share of messages</span></div>
        <div className={s.habits}>
          {habits.map((h) => (
            <div key={h.label} className={s.habit}>
              <span className={s.hl}>{h.label}</span>
              <span className={s.track}><span className={s.fill} style={{ transform: `scaleX(${h.v})` }} /></span>
              <span className={s.pct}>{Math.round(h.v * 100)}%</span>
            </div>
          ))}
        </div>
      </section>

      <div className="grid-2 collapse">
        <section className="card">
          <div className="card-head"><span className="label">Laugh</span></div>
          {p.laughs.length ? (
            <>
              <p className={s.laugh}>{p.laughs[0].term}</p>
              <Ranks items={p.laughs.slice(1, 4)} />
            </>
          ) : <p className="muted small">Doesn&rsquo;t laugh in text. Noted.</p>}
        </section>
        <section className="card">
          <div className="card-head"><span className="label">Emoji</span><span className="label">{Math.round(p.emojiRate * 100)}%</span></div>
          {p.topEmoji.length ? (
            <div className={s.emoji}>
              {p.topEmoji.slice(0, 6).map((e, i) => <span key={e.term} style={{ fontSize: i === 0 ? 40 : 24 }} title={`${e.count}×`}>{e.term}</span>)}
            </div>
          ) : <p className="muted small">No emoji. Pure text.</p>}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><span className="label">Words you lean on</span><span className="label">vs everyday English</span></div>
        {p.sampleCount < 40 ? <p className="muted small" style={{ margin: 0 }}>Needs 40 or more messages to tell your words from everyone&rsquo;s.</p> : p.signatureWords.length ? (
          <div className={s.words}>
            {p.signatureWords.map((w, i) => (
              <span key={w.term} className={s.word} style={{ fontSize: 15 + Math.max(0, 12 - i) * 1.3, opacity: 1 - i * 0.04 }}>
                {w.term}<sup>{w.count}</sup>
              </span>
            ))}
          </div>
        ) : <p className="muted small">Not enough text yet.</p>}
      </section>

      <section className="card">
        <div className="card-head"><span className="label">Signature phrases</span></div>
        {p.sampleCount < 40 ? <p className="muted small" style={{ margin: 0 }}>Needs 40 or more messages.</p> : p.signaturePhrases.length ? <Ranks items={p.signaturePhrases.slice(0, 8)} quote /> : <p className="muted small">No repeated phrases yet. Feed it more.</p>}
      </section>

      <div className="grid-2 collapse">
        <section className="card">
          <div className="card-head"><span className="label">Opens with</span></div>
          <div className="chips">{p.openers.slice(0, 6).map((o) => <span key={o.term} className="chip">{o.term}</span>)}</div>
        </section>
        <section className="card">
          <div className="card-head"><span className="label">Shorthand</span></div>
          {p.shorthand.length ? <div className="chips">{p.shorthand.slice(0, 8).map((o) => <span key={o.term} className="chip">{o.term}</span>)}</div> : <p className="muted small">Spells everything out.</p>}
        </section>
      </div>

      <section className="card phos">
        <div className="card-head"><label htmlFor="probe" className="label spirit">Tongue test: type a line, see if it&rsquo;s you</label></div>
        <input id="probe" className="field" value={probe} onChange={(e) => setProbe(e.target.value)} placeholder="Dear Sir, I am writing to confirm our meeting." maxLength={400} />
        {score !== null && (
          <div className="stack rise" style={{ marginTop: 12 }}>
            <Meter value={score} label={`like ${twin.name}`} />
            <ul className={s.parts}>
              {parts.map((x) => (
                <li key={x.label}><span className="label">{x.label}</span><span className={s.partBar}><span style={{ transform: `scaleX(${x.score / 100})` }} /></span><span className="small muted">{x.note}</span></li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="stack">
        <Link href="/draft" className="btn primary block">Let it draft a reply</Link>
        <Link href="/feed" className="btn block">Feed it more</Link>
        <Link href="/settings" className="btn ghost block">Your data, haunt level and delete</Link>
      </div>
    </div>
  );
}


function Ranks({ items, quote }: { items: Ranked[]; quote?: boolean }) {
  return (
    <ol className={s.ranks}>
      {items.map((r) => (
        <li key={r.term}><span>{quote ? `“${r.term}”` : r.term}</span><span className="label">×{r.count}</span></li>
      ))}
    </ol>
  );
}
