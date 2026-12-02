"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Twin } from "@/lib/types";
import { briefWithMemory, draft, getDemoTwin, rooms, ApiFail } from "@/lib/client";
import { pickHumanIndex, twinAnswerOk } from "@/lib/game";
import { likeness } from "@/lib/style";
import { averageFeatures } from "@/lib/voiceprint";
import { getRooms, markDemoRoom, saveRoom, useTwin } from "@/lib/store";
import { FRIEND_QUESTIONS, SEED_FRIEND } from "@/lib/seed";
import { Asked, Pair, Verdict } from "@/components/Round";
import { Voiceprint } from "@/components/Voiceprint";
import { plural } from "@/lib/plural";
import s from "./friends.module.css";

const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

/** Open a room for the group chat. Or, with nobody around, let Theo guess. */
export default function Friends() {
  const router = useRouter();
  const { ready, twin } = useTwin();
  const own = twin && !twin.demo ? twin : null;
  const [creating, setCreating] = useState<"own" | "alex" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [practice, setPractice] = useState(false);

  async function open(t: Twin, kind: "own" | "alex") {
    setCreating(kind); setErr(null);
    try {
      const brief = await briefWithMemory(t, "a friend asks you a personal question", 20);
      const r = await rooms.create(brief);
      saveRoom(r.code, r.hostToken);
      if (kind === "alex") markDemoRoom(r.code);
      router.push(`/r/${r.code}`);
    } catch (e) {
      setErr(e instanceof ApiFail && e.status === 429 ? "Lots of rooms were opened from this network just now. Try again a bit later." : "Couldn't open a room. Check your connection and try again.");
      setCreating(null);
    }
  }

  if (!ready) return <div className="page" />;
  const hosting = Object.keys(getRooms()).slice(-2).reverse();
  if (practice && own) return <Practice twin={own} onExit={() => setPractice(false)} />;

  return (
    <div className="page wide stack-lg">
      <div className={s.hero}>
        <div className="stack">
          <h1 className="display">Can your friends <em>tell?</em></h1>
          <p className="lede">Open a room and send the link to the group chat. They ask you anything. You and your twin both answer. They pick the real you.</p>
        </div>
        {own ? (
          <div className={`card ${s.box}`}>
            <div className="row">
              <Voiceprint features={averageFeatures(own.samples.map((x) => x.text))} size={64} twin={averageFeatures(own.samples.map((x) => x.text))} />
              <div className="stack" style={{ gap: 2 }}>
                <strong className={s.name}>{own.name}&rsquo;s twin</strong>
                <span className="muted small">Learned from {plural(own.samples.length, "message")}</span>
              </div>
            </div>
            <button className="btn primary lg block" onClick={() => open(own, "own")} disabled={!!creating}>{creating === "own" ? "Opening a room…" : "Open a room"}</button>
            <p className="small muted" style={{ margin: 0 }}>The room closes by itself after 24 hours.</p>
            {err && <p className="notice warn" role="alert" style={{ margin: 0 }}>{err}</p>}
            {hosting.length > 0 && (
              <div className="row wrap" style={{ gap: 8 }}>
                <span className="small muted">Back to</span>
                {hosting.map((c) => <Link key={c} href={`/r/${c}`} className="btn sm">Room {c}</Link>)}
              </div>
            )}
          </div>
        ) : (
          <div className={`card ${s.box}`}>
            <strong className={s.name}>First, your twin.</strong>
            <p className="muted" style={{ margin: 0 }}>Paste some texts you&rsquo;ve sent. It takes about two minutes.</p>
            <Link href="/build" className="btn primary lg block">Build my twin</Link>
            <button className="btn block" onClick={() => open(getDemoTwin(), "alex")} disabled={!!creating}>{creating === "alex" ? "Opening a room…" : "Or host as Alex, just to try it"}</button>
            <p className="small muted" style={{ margin: 0 }}>Hosting as Alex, you answer the questions as Alex would.</p>
            {err && <p className="notice warn" role="alert" style={{ margin: 0 }}>{err}</p>}
          </div>
        )}
      </div>

      {own && (
        <section className={`card line ${s.practice}`}>
          <div className="stack" style={{ gap: 4 }}>
            <strong>Nobody around?</strong>
            <span className="muted">{SEED_FRIEND.name} asks, you answer, your twin answers. {SEED_FRIEND.name} guesses.</span>
          </div>
          <button className="btn" onClick={() => setPractice(true)}>Practice with {SEED_FRIEND.name}</button>
        </section>
      )}
    </div>
  );
}

// ---------- practice: you answer, your twin answers, Theo guesses ----------
function Practice({ twin, onExit }: { twin: Twin; onExit: () => void }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * FRIEND_QUESTIONS.length));
  const [mine, setMine] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<(0 | 1)[]>([]);
  const [result, setResult] = useState<{ answers: [string, string]; humanIndex: 0 | 1; guess: 0 | 1; match: [number, number] } | null>(null);
  const [score, setScore] = useState({ played: 0, fooled: 0 });
  const q = FRIEND_QUESTIONS[i % FRIEND_QUESTIONS.length];
  const theo = SEED_FRIEND.name;

  async function submit() {
    const human = mine.trim();
    if (!human) return;
    setBusy(true);
    const d = await draft(twin, q, { count: 1, lengthHint: words(human), kind: "answer" });
    let tw = (d.drafts[0]?.text ?? "").trim();
    if (!twinAnswerOk(human, tw)) tw = `${tw} honestly`.trim();
    const hi = pickHumanIndex(Math.random, history);
    const answers: [string, string] = hi === 0 ? [human, tw] : [tw, human];
    const match: [number, number] = [likeness(answers[0], twin.profile), likeness(answers[1], twin.profile)];
    // Theo knows how you text: he picks the answer that sounds more like you, with a little doubt.
    const sc = match.map((m) => m + (Math.random() * 16 - 8));
    const g: 0 | 1 = sc[0] >= sc[1] ? 0 : 1;
    setHistory((h) => [...h, hi]);
    setResult({ answers, humanIndex: hi, guess: g, match });
    setScore((x) => ({ played: x.played + 1, fooled: x.fooled + (g !== hi ? 1 : 0) }));
    setBusy(false);
  }

  return (
    <div className="page wide stack-lg">
      <div className="spread">
        <button className="btn sm" onClick={onExit}>Back</button>
        {score.played > 0 && <span className="label">Twin fooled {theo} {score.fooled} of {score.played}</span>}
      </div>
      <Asked asker={theo} name="you" />
      {!result ? (
        <div className="stack">
          <h1 className={s.q}>{q.charAt(0).toUpperCase() + q.slice(1)}?</h1>
          <label htmlFor="practice-answer" className="sr-only">Your answer</label>
          <textarea id="practice-answer" className="field" rows={3} value={mine} onChange={(e) => setMine(e.target.value)} placeholder="Answer the way you'd text it" maxLength={500} disabled={busy} />
          <button className="btn primary lg" disabled={!mine.trim() || busy} onClick={submit}>{busy ? "Your twin is answering too…" : "Send my answer"}</button>
        </div>
      ) : (
        <>
          <Verdict fooled={result.guess !== result.humanIndex} picker={theo} humanName={twin.name} twinMatch={result.match[result.humanIndex === 0 ? 1 : 0]} print={averageFeatures(twin.samples.map((x) => x.text))} />
          <Pair answers={result.answers} humanName={twin.name} reveal={result} pickedBy={`${theo}'s pick`} />
          <button className="btn primary lg" style={{ alignSelf: "flex-start" }} onClick={() => { setResult(null); setMine(""); setI((n) => n + 1); }}>Next question</button>
        </>
      )}
    </div>
  );
}
