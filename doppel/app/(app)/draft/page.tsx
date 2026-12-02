"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { STOCK_VOICES, type StockVoice, type Twin } from "@/lib/types";
import { draft, speak, type DraftResult } from "@/lib/client";
import { likeness, likenessBreakdown } from "@/lib/style";
import { updateStats, useTwin } from "@/lib/store";
import { COPY_LINE, organLabel, withCopyLine } from "@/lib/labels";
import { clip } from "@/lib/plural";
import { DRAFT_EXAMPLES } from "@/lib/seed";
import { Meter } from "@/components/Meter";
import { NoTwin } from "@/components/NoTwin";
import s from "./draft.module.css";

const STEERS = ["shorter", "warmer", "say yes", "say no, kindly", "buy me time", "funnier"];
const CONTROL = "Thank you for reaching out! I would be delighted to attend. Please let me know if there is anything I can bring.";

export default function DraftPage() {
  const { ready, twin } = useTwin();
  if (!ready) return <div className="page"><p className="whisper caret">waking the twin</p></div>;
  if (!twin) return <NoTwin what="draft replies in your voice" />;
  return <Drafter twin={twin} />;
}

function Drafter({ twin }: { twin: Twin }) {
  const [incoming, setIncoming] = useState("");
  const [steer, setSteer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<DraftResult | null>(null);
  const [texts, setTexts] = useState<string[]>([]);
  const [copied, setCopied] = useState<number | null>(null);
  const [why, setWhy] = useState<number | null>(null);
  const [voice, setVoice] = useState<StockVoice>("coral");
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const [voiceMode, setVoiceMode] = useState<"model" | "offline">("model");
  const [showMem, setShowMem] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => { audio.current?.pause(); if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel(); }, []);

  async function go(text = incoming, st = steer) {
    if (!text.trim()) return;
    setBusy(true); setCopied(null); setShowMem(false);
    const r = await draft(twin, text.trim(), { steer: st ?? undefined, count: 3 });
    setRes(r); setTexts(r.drafts.map((d) => d.text)); setBusy(false);
  }

  async function copy(i: number) {
    const t = withCopyLine(texts[i]);
    try { await navigator.clipboard.writeText(t); setCopied(i); if (!twin.demo) updateStats((st) => ({ ...st, draftsCopied: st.draftsCopied + 1 })); setTimeout(() => setCopied(null), 1800); } catch { setCopied(-1); }
  }

  async function say(i: number) {
    setVoiceErr(null); setSpeaking(i); setVoiceMode("model");
    audio.current?.pause();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    const r = await speak(texts[i], voice);
    if (r.kind === "offline") {
      if (!("speechSynthesis" in window)) { setSpeaking(null); setVoiceErr("Read-aloud is unavailable here. The drafts still work."); return; }
      setVoiceMode("offline");
      const u = new SpeechSynthesisUtterance(texts[i]);
      u.onend = () => setSpeaking(null);
      u.onerror = () => setSpeaking(null);
      window.speechSynthesis.speak(u);
      return;
    }
    const url = r.url;
    const a = new Audio(url);
    audio.current = a;
    a.onended = () => { setSpeaking(null); URL.revokeObjectURL(url); };
    a.play().catch(() => setSpeaking(null));
  }

  return (
    <div className="page stack-lg">
      <div className="stack">
        <p className="label spirit">In {twin.name}&rsquo;s voice</p>
        <h1 className="title">What did they send you?</h1>
      </div>

      <div className="stack">
        <textarea
          className="field"
          rows={3}
          value={incoming}
          onChange={(e) => setIncoming(e.target.value)}
          placeholder="Paste the message you need to answer"
          maxLength={1500}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) go(); }}
        />
        {!incoming && (
          <div className="scroll-x" aria-label="Example messages">
            {DRAFT_EXAMPLES.map((ex) => (
              <button key={ex} className="chip" onClick={() => { setIncoming(ex); go(ex); }}>{ex}</button>
            ))}
          </div>
        )}
        <div className="scroll-x" role="group" aria-label="Steer the drafts">
          {STEERS.map((st) => (
            <button key={st} className={`chip ${steer === st ? "on" : ""}`} aria-pressed={steer === st} onClick={() => setSteer(steer === st ? null : st)}>{st}</button>
          ))}
        </div>
        <button className="btn primary block" disabled={!incoming.trim() || busy} onClick={() => go()}>
          {busy ? "Writing as you…" : res ? "Write three more" : "Write three replies"}
        </button>
      </div>

      {busy && (
        <div className="stack" aria-live="polite">
          <p className="whisper caret">memory is pulling your past replies. the mouth is borrowing your habits</p>
          {[0, 1, 2].map((i) => <div key={i} className={s.ghost} style={{ animationDelay: `${i * 120}ms` }} />)}
        </div>
      )}

      {!busy && res && (
        <section className="stack" aria-live="polite">
          <div className="spread">
            <span className="label">{res.mode === "model" ? "Written by the Mouth · gpt-5.4-mini" : "Written offline by the stand-in"}</span>
            {res.mode === "offline" && <span className="tag amber">offline</span>}
          </div>
          {texts.map((t, i) => {
            const score = likeness(t, twin.profile);
            return (
              <article key={i} className={`card ${s.draft} rise`} style={{ animationDelay: `${i * 90}ms` }}>
                <textarea
                  className={s.text}
                  value={t}
                  onChange={(e) => setTexts((xs) => xs.map((x, j) => (j === i ? e.target.value : x)))}
                  aria-label={`Draft ${i + 1}, editable`}
                  rows={Math.min(6, Math.max(2, Math.ceil(t.length / 34)))}
                />
                <Meter value={score} label={`like ${twin.name}`} compact />
                {why === i && (
                  <ul className={s.why}>
                    {likenessBreakdown(t, twin.profile).map((x) => (
                      <li key={x.label}><span className="label">{x.label}</span><span className={s.whyBar}><span style={{ transform: `scaleX(${x.score / 100})` }} /></span><span className="small muted">{x.note}</span></li>
                    ))}
                  </ul>
                )}
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="btn sm primary" style={{ minWidth: 92 }} aria-label={`Copy draft ${i + 1}, adds ${COPY_LINE}`} onClick={() => copy(i)}><span role="status">{copied === i ? "Copied" : "Copy"}</span>{copied !== i && <span className="small"> · adds {COPY_LINE}</span>}</button>
                  <button className="btn sm" onClick={() => say(i)} disabled={speaking !== null}>{speaking === i ? "Speaking…" : "Read aloud"}</button>
                  <button className="btn sm ghost" aria-expanded={why === i} onClick={() => setWhy(why === i ? null : i)}>{why === i ? "Hide why" : "Why this score"}</button>
                </div>
              </article>
            );
          })}
          {speaking !== null && <p className="small muted" role="status">{organLabel("voicebox", voiceMode)}</p>}
          {copied === -1 && <p className="notice amber">Clipboard blocked by the browser. Long-press the draft to copy it.</p>}

          <div className={`card flat ${s.control}`}>
            <span className="small">For comparison, a generic AI reply:</span>
            <p className={s.controlText}>&ldquo;{CONTROL}&rdquo;</p>
            <Meter value={likeness(CONTROL, twin.profile)} label={`like ${twin.name}`} compact tone="ink" />
          </div>

          <div className="card flat stack">
            <p className="small" style={{ margin: 0 }}>Copied drafts end with &ldquo;{COPY_LINE}&rdquo;. Your friends should know when the twin wrote something.</p>
            <div className="spread">
              <span className="small">Read-aloud voice</span>
              <select className="field" style={{ width: "auto", padding: "8px 10px" }} value={voice} onChange={(e) => setVoice(e.target.value as StockVoice)} aria-label="Stock voice">
                {STOCK_VOICES.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <p className="small muted" style={{ margin: 0 }}>VOICE BOX uses a synthetic stock voice. Doppel never clones your real voice.</p>
            {voiceErr && <p className="notice amber" role="alert">{voiceErr}</p>}
          </div>

          <div className="card flat">
            <button className={s.memBtn} onClick={() => setShowMem((v) => !v)} aria-expanded={showMem}>
              <span className="label">Memory pulled {res.brief.examples.length} things you actually said</span>
              <span className="label">{showMem ? "hide" : "show"}</span>
            </button>
            {showMem && (
              <ul className={s.mem}>
                {res.brief.examples.map((e, i) => (
                  <li key={i}>
                    {e.context && <span className="small muted" dir="auto">Replying to: {clip(e.context, 90)}</span>}
                    <span className="bubble out" dir="auto" style={{ alignSelf: "flex-start" }}>{e.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {twin.demo && (
        <p className="small muted">This is Mara&rsquo;s demo twin. <Link href="/consent">Build your own</Link> to draft in your voice.</p>
      )}
      {!twin.demo && !res && !busy && (
        <p className="small muted">Tip: the drafts get closer the more you <Link href="/feed">feed it</Link>.</p>
      )}
    </div>
  );
}
