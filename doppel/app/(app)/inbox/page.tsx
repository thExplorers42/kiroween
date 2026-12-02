"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Twin } from "@/lib/types";
import { draft } from "@/lib/client";
import { likeness } from "@/lib/style";
import { updateStats, useStats, useTwin } from "@/lib/store";
import { INBOX_THREADS } from "@/lib/seed";
import { GENERIC_INBOX, type InboxThread } from "@/lib/inbox";
import { Meter } from "@/components/Meter";
import { NoTwin } from "@/components/NoTwin";
import { useTypewriter } from "@/components/useTypewriter";
import s from "./inbox.module.css";

/** Escalation stages, by thread index. */
const stageOf = (i: number) => (i === 0 ? "assist" : i === 1 ? "suggest" : i < 4 ? "pretype" : "autosend");
const STAGE_COPY = {
  assist: { tag: "day 1 · it drafts", line: "Ask your twin for a draft when you want one." },
  suggest: { tag: "then · it suggests", line: "It wrote one before you asked." },
  pretype: { tag: "then · it pre-types", line: "It has started typing before you finish reading." },
  autosend: { tag: "then · it sends", line: "It sends on its own unless you stop it." },
} as const;

export default function InboxPage() {
  const { ready, twin } = useTwin();
  if (!ready) return <div className="page"><p className="whisper caret">loading messages</p></div>;
  if (!twin) return <NoTwin what="answer your messages" />;
  return <Inbox twin={twin} />;
}

type Outcome = { thread: number; by: "you" | "twin"; text: string; you?: number; twin: number; first: boolean; suggested: boolean };

function Inbox({ twin }: { twin: Twin }) {
  const threads: InboxThread[] = twin.demo ? INBOX_THREADS : GENERIC_INBOX;
  const [idx, setIdx] = useState(0);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const done = idx >= threads.length;

  return (
    <div className="page stack-lg">
      <div className="stack">
        <div className="spread">
          <p className="label">Practice inbox</p>
          <span className="label">{Math.min(idx + 1, threads.length)} / {threads.length}</span>
        </div>
        <h1 className="title">{done ? (outcomes.some((o) => o.by === "twin") ? "It answered for you." : "You answered everything yourself.") : "Your messages, answered."}</h1>
        <p className="small muted" style={{ margin: 0 }}>Practice inbox with made-up messages. Nothing here is sent to anyone.</p>
        <div className={s.progress} aria-hidden>
          {threads.map((_, i) => <span key={i} className={`${s.pip} ${i < idx ? s.pipDone : ""} ${i === idx ? s.pipNow : ""} ${outcomes.find((o) => o.thread === i)?.by === "twin" ? s.pipTwin : ""}`} />)}
        </div>
      </div>
      {done ? (
        <Summary twin={twin} outcomes={outcomes} onRestart={() => { setIdx(0); setOutcomes([]); }} />
      ) : (
        <Thread
          key={idx}
          index={idx}
          thread={threads[idx]}
          twin={twin}
          onDone={(o) => {
            setOutcomes((xs) => [...xs, o]);
            if (!twin.demo) updateStats((st) => ({
              ...st,
              twinFirst: st.twinFirst + (o.first ? 1 : 0),
              suggested: st.suggested + (o.suggested ? 1 : 0),
              inboxReplies: st.inboxReplies + 1,
              inboxByTwin: st.inboxByTwin + (o.by === "twin" ? 1 : 0),
              twinLikeness: [...st.twinLikeness, o.twin].slice(-50),
              yourLikeness: o.you !== undefined ? [...st.yourLikeness, o.you].slice(-50) : st.yourLikeness,
            }));
            setIdx((i) => i + 1);
          }}
        />
      )}
    </div>
  );
}

function Thread({ index, thread: t, twin, onDone }: { index: number; thread: InboxThread; twin: Twin; onDone: (o: Outcome) => void }) {
  const stage = stageOf(index);
  const [arrived, setArrived] = useState(0);
  const [twinText, setTwinText] = useState<string | null>(null);
  const [mode, setMode] = useState<"model" | "offline">("model");
  const [asked, setAsked] = useState(stage !== "assist");
  const [mine, setMine] = useState("");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [stopped, setStopped] = useState(false);
  const [sent, setSent] = useState<null | { by: "you" | "twin"; text: string }>(null);
  const firstRef = useRef<"twin" | "you" | null>(null);
  const incoming = t.messages.join("\n");

  // Messages arrive one by one, like a real chat.
  useEffect(() => {
    if (arrived >= t.messages.length) return;
    const id = setTimeout(() => setArrived((n) => n + 1), arrived === 0 ? 500 : 1300);
    return () => clearTimeout(id);
  }, [arrived, t.messages.length]);

  // From stage 2 the twin starts as soon as the first message lands.
  useEffect(() => {
    if (!asked || twinText !== null) return;
    if (stage === "suggest" && arrived < t.messages.length) return;
    if (stage !== "assist" && arrived < 1) return;
    let live = true;
    draft(twin, incoming, { count: 1 }).then((r) => {
      if (!live) return;
      setTwinText(r.drafts[0]?.text ?? "");
      setMode(r.mode);
    });
    return () => { live = false; };
  }, [asked, arrived, stage, twin, incoming, twinText, t.messages.length]);

  const { shown, done: typed } = useTypewriter(twinText, { cps: stage === "assist" || stage === "suggest" ? 60 : 18, startDelay: stage === "pretype" || stage === "autosend" ? 300 : 0 });
  const twinScore = useMemo(() => (twinText ? likeness(twinText, twin.profile) : 0), [twinText, twin.profile]);
  const myScore = mine.trim() ? likeness(mine, twin.profile) : null;

  useEffect(() => {
    if (typed && twinText && !firstRef.current && !mine.trim()) firstRef.current = "twin";
  }, [typed, twinText, mine]);

  // Stage 3: once typed, the twin counts down and sends unless stopped or you are typing.
  useEffect(() => {
    if (stage !== "autosend" || !typed || stopped || sent || mine.trim()) { setCountdown(null); return; }
    setCountdown(5);
    const id = setInterval(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => clearInterval(id);
  }, [stage, typed, stopped, sent, mine]);
  useEffect(() => {
    if (countdown === 0 && twinText && !sent) send("twin");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  function send(by: "you" | "twin") {
    const text = by === "twin" ? twinText! : mine.trim();
    if (!text) return;
    if (!firstRef.current) firstRef.current = by === "you" ? "you" : "twin";
    setSent({ by, text });
    setCountdown(null);
  }

  const allArrived = arrived >= t.messages.length;
  const info = STAGE_COPY[stage];

  return (
    <section className={`card ${s.phone}`}>
      <header className={s.who}>
        <span className={s.avatar} aria-hidden>{t.avatar}</span>
        <div style={{ minWidth: 0 }}>
          <strong style={{ fontWeight: 500 }}>{t.from}</strong>
          <div className="label">{allArrived ? "online" : "typing…"}</div>
        </div>
        <span className={`tag ${stage === "autosend" ? "amber" : "phos"}`} style={{ marginLeft: "auto" }}>{info.tag}</span>
      </header>

      <div className={s.chat} aria-live="polite">
        {t.messages.slice(0, arrived).map((m, i) => <p key={i} dir="auto" className="bubble in rise">{m}</p>)}
        {!allArrived && <p className={`bubble in ${s.dots}`}><span className="sr-only">{t.from} is typing</span><span aria-hidden /><span aria-hidden /><span aria-hidden /></p>}
        {sent && (
          <div className={`${s.sent} rise`}>
            <p dir="auto" className={`bubble ${sent.by === "twin" ? "twin" : "out"}`}>{sent.text}</p>
            <span className="label" style={{ alignSelf: "flex-end" }}>{sent.by === "twin" ? "sent by your twin" : "sent by you"}</span>
          </div>
        )}
      </div>

      {!sent && (
        <div className={s.compose}>
          <p className="small muted" style={{ margin: 0 }}>{info.line}</p>
          {!asked && (
            <button className="btn block" onClick={() => setAsked(true)} disabled={!allArrived}>Ask your twin for a draft</button>
          )}
          {asked && (
            <div className={s.twinBox}>
              <div className="spread">
                <span className="label phos">{twinText === null ? (stage === "suggest" ? "twin is waiting for you to finish" : "twin is reading") : typed ? (stage === "suggest" ? `twin · suggested, unasked · ${mode === "model" ? "gpt-5.4-mini" : "stand-in, offline"}` : `twin · ${mode === "model" ? "gpt-5.4-mini" : "stand-in, offline"}`) : "twin is typing as you"}</span>
                {typed && twinText && <span className="label">{twinScore}% like {twin.name}</span>}
              </div>
              <p className={`${s.twinText} ${!typed ? "caret" : ""}`}>{shown || (twinText === null ? "" : " ")}</p>
              {typed && twinText && (
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="btn sm primary" onClick={() => send("twin")}>Send this</button>
                  {countdown !== null && countdown > 0 && (
                    <>
                      <span className="amber" style={{ color: "var(--amber)", fontSize: 15 }} role="status">Sending in {countdown}</span>
                      <button className="btn sm danger" onClick={() => setStopped(true)}>Stop it</button>
                    </>
                  )}
                  {stopped && <span className="label">stopped. your turn</span>}
                </div>
              )}
            </div>
          )}
          <div className="stack" style={{ gap: 8 }}>
            <label className="small" htmlFor={`mine-${index}`} style={{ color: "var(--ink-2)" }}>Or write it yourself</label>
            <textarea id={`mine-${index}`} className="field" rows={2} value={mine} onChange={(e) => setMine(e.target.value)} placeholder="your reply" maxLength={600} style={{ minHeight: 64 }} />
            {myScore !== null && <Meter value={myScore} label={`you, like ${twin.name}`} compact tone="ink" />}
            <div className="row wrap" style={{ gap: 8 }}>
              <button className="btn sm" disabled={!mine.trim()} onClick={() => send("you")}>Send mine</button>
              {twin.demo && t.yourReply && !mine && (
                <button className="chip" onClick={() => setMine(t.yourReply!)}>use what Mara really sent</button>
              )}
            </div>
          </div>
        </div>
      )}

      {sent && (
        <div className={`${s.compare} rise`}>
          {twinText && <Meter value={twinScore} label="your twin, like you" compact />}
          {mine.trim() && <Meter value={myScore ?? 0} label="you, like you" compact tone="ink" />}
          {twinText && myScore !== null && twinScore > myScore && (
            <p className="whisper" style={{ margin: 0 }}>it sounds more like you than you do</p>
          )}
          <button
            className="btn primary block"
            onClick={() => onDone({ thread: index, by: sent.by, text: sent.text, you: myScore ?? undefined, twin: twinScore, first: firstRef.current === "twin" && stage !== "assist", suggested: stage === "suggest" })}
          >
            Next message
          </button>
        </div>
      )}
    </section>
  );
}

function Summary({ twin, outcomes, onRestart }: { twin: Twin; outcomes: Outcome[]; onRestart: () => void }) {
  const stats = useStats();
  const twinSent = outcomes.filter((o) => o.by === "twin").length;
  const first = outcomes.filter((o) => o.first).length;
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const tAvg = avg(outcomes.map((o) => o.twin));
  const yAvg = avg(outcomes.flatMap((o) => (o.you !== undefined ? [o.you] : [])));
  return (
    <section className="stack-lg rise">
      <div className={`card phos ${s.summary}`}>
        <p className={s.big}>{twinSent}<span>/{outcomes.length}</span></p>
        <p style={{ margin: 0 }}>replies were sent by your twin. It was ready first {first} {first === 1 ? "time" : "times"}.</p>
      </div>
      <div className="grid-2">
        <div className="card"><Meter value={tAvg ?? 0} label="twin, like you" /></div>
        <div className="card">{yAvg !== null ? <Meter value={yAvg} label="you, like you" tone="ink" /> : <p className="small muted" style={{ margin: 0 }}>You didn&rsquo;t write any yourself.</p>}</div>
      </div>
      {tAvg !== null && yAvg !== null && tAvg > yAvg && (
        <p className="whisper">{twin.name.toLowerCase()}, your twin is more you than you are</p>
      )}
      <p className="muted small" style={{ margin: 0 }}>
        All time: the twin was first {stats.twinFirst} {stats.twinFirst === 1 ? "time" : "times"}. The meter only measures style. Whether your friends notice is a different test.
      </p>
      <Link href="/play" className="btn primary block">Test it on a friend: Who&rsquo;s real?</Link>
      <button className="btn ghost block" onClick={onRestart}>Run the inbox again</button>
    </section>
  );
}
