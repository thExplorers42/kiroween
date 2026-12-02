"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Twin } from "@/lib/types";
import { draft, getDemoTwin, briefWithMemory, rooms, ApiFail } from "@/lib/client";
import { pickHumanIndex, twinAnswerOk } from "@/lib/game";
import { likeness } from "@/lib/style";
import { markDemoRoom, saveRoom, updateStats, useStats, useTwin } from "@/lib/store";
import { FRIEND_QUESTIONS, LANDING_ROUND, SEED_FRIEND, SOLO_ROUNDS } from "@/lib/seed";
import { Guess } from "@/components/Guess";
import s from "./play.module.css";

type Mode = "menu" | "friend" | "human";
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

export default function Play() {
  const [mode, setMode] = useState<Mode>("menu");
  if (mode === "friend") return <BeTheFriend onExit={() => setMode("menu")} />;
  if (mode === "human") return <BeTheHuman onExit={() => setMode("menu")} />;
  return <Menu onPick={setMode} />;
}

function Menu({ onPick }: { onPick: (m: Mode) => void }) {
  const router = useRouter();
  const { twin } = useTwin();
  const stats = useStats();
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const own = twin && !twin.demo ? twin : null;

  async function open() {
    const t = twin ?? getDemoTwin();
    setCreating(true); setErr(null);
    try {
      const brief = await briefWithMemory(t, "a friend asks you a personal question", 20);
      const r = await rooms.create(brief);
      saveRoom(r.code, r.hostToken);
      if (!own) markDemoRoom(r.code);
      router.push(`/r/${r.code}`);
    } catch (e) {
      setErr(e instanceof ApiFail && e.status === 429 ? "Too many rooms from this connection. Try again in an hour." : "Couldn't open a room right now. The solo games still work.");
      setCreating(false);
    }
  }

  return (
    <div className="page stack-lg">
      <div className="stack">
        <p className="label">Who&rsquo;s real?</p>
        <h1 className="title">One answer is human. One is the twin.</h1>
        <p className="muted" style={{ margin: 0 }}>
          A friend asks a question. You and your twin both answer, hidden. They guess which one is you. The score is the honest measure of your twin: how often the people who know you can tell.
        </p>
      </div>

      <button className={`card ${s.mode}`} onClick={() => onPick("friend")}>
        <span className="tag phos">solo · 2 min</span>
        <strong className={s.mt}>Spot the real Mara</strong>
        <span className="muted small">You are the friend. Mara answered these herself. Her twin answers live. Pick the human.</span>
        {stats.soloRounds > 0 && <span className="label">fooled {stats.soloFooled} of {stats.soloRounds} so far</span>}
      </button>

      {own ? (
        <button className={`card ${s.mode}`} onClick={() => onPick("human")}>
          <span className="tag">practice · your twin</span>
          <strong className={s.mt}>Fool {SEED_FRIEND.name}</strong>
          <span className="muted small">{SEED_FRIEND.name} asks you questions. You answer, your twin answers, and {SEED_FRIEND.name} picks the one that sounds more like you. Practice only: it doesn&rsquo;t move your replacement meter.</span>
        </button>
      ) : (
        <div className={`card ${s.mode} ${s.static}`}>
          <span className="tag">needs your twin</span>
          <strong className={s.mt}>Fool {SEED_FRIEND.name}</strong>
          <span className="muted small">{SEED_FRIEND.name} asks you questions. You answer, your twin answers, and {SEED_FRIEND.name} picks the one that sounds more like you.</span>
          <Link href="/consent" className="btn sm">Build your twin first</Link>
        </div>
      )}

      <div className={`card ${s.mode} ${s.static}`}>
        <strong className={s.mt}>Open a room for a real friend</strong>
        <span className="muted small">
          {own ? `Your twin joins the room with your style numbers and 20 of your messages. The room deletes itself in 24 hours.` : `You have no twin of your own yet, so you'll host as Mara and answer in her place. Fun with two phones.`}
        </span>
        <button className="btn primary block" onClick={open} disabled={creating}>{creating ? "Opening…" : "Open a room"}</button>
        {err && <p className="notice amber" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>
    </div>
  );
}

// ---------- solo: you are the friend, guessing between Mara and her twin ----------
type SoloRound = { question: string; asker: string; answers: [string, string] | null; humanIndex: 0 | 1; guess?: 0 | 1 };

function BeTheFriend({ onExit }: { onExit: () => void }) {
  const mara = useMemo(() => getDemoTwin(), []);
  const deck = useMemo(() => SOLO_ROUNDS.filter((r) => r.question !== LANDING_ROUND.question), []);
  const [i, setI] = useState(0);
  const [round, setRound] = useState<SoloRound | null>(null);
  const [score, setScore] = useState({ played: 0, fooled: 0 });
  const [finished, setFinished] = useState(false);
  const prefetch = useRef(new Map<number, Promise<string>>());
  const ROUNDS = 5;

  const twinAnswer = useCallback((k: number) => {
    if (!prefetch.current.has(k)) {
      const r = deck[k % deck.length];
      prefetch.current.set(k, draft(mara, r.question, { count: 1, lengthHint: words(r.human), kind: "answer" }).then((d) => {
        const t = d.drafts[0]?.text ?? "";
        return twinAnswerOk(r.human, t) ? t : t + " tbh";
      }));
    }
    return prefetch.current.get(k)!;
  }, [deck, mara]);

  useEffect(() => {
    const r = deck[i % deck.length];
    const hi = pickHumanIndex(Math.random);
    setRound({ question: r.question, asker: r.asker, answers: null, humanIndex: hi });
    let live = true;
    twinAnswer(i).then((t) => {
      if (!live) return;
      const pair: [string, string] = hi === 0 ? [r.human, t] : [t, r.human];
      setRound((cur) => (cur ? { ...cur, answers: pair } : cur));
      twinAnswer(i + 1); // warm the next one
    });
    return () => { live = false; };
  }, [i, deck, twinAnswer]);

  function onGuess(g: 0 | 1) {
    if (!round) return;
    const fooled = g !== round.humanIndex;
    setRound({ ...round, guess: g });
    setScore((sc) => ({ played: sc.played + 1, fooled: sc.fooled + (fooled ? 1 : 0) }));
    updateStats((st) => ({ ...st, soloRounds: st.soloRounds + 1, soloFooled: st.soloFooled + (fooled ? 1 : 0) }));
  }

  return (
    <div className="page stack-lg">
      <div className="spread">
        <button className="btn sm ghost" onClick={onExit}>Back to modes</button>
        <span className="label">{finished ? "final score" : `round ${Math.min(ROUNDS, score.played + (round?.guess === undefined ? 1 : 0))} of ${ROUNDS} · fooled ${score.fooled}`}</span>
      </div>
      {finished && (
        <section className="stack-lg rise">
          <div className="card phos stack">
            <p className={s.final}>{score.fooled}<span>/{ROUNDS}</span></p>
            <p className="label" style={{ margin: 0 }}>times the twin fooled you</p>
            <p style={{ margin: 0 }}>{score.fooled >= 3 ? "Mara's twin fooled you more often than not." : score.fooled >= 1 ? `The twin got you ${score.fooled === 1 ? "once" : `${score.fooled} times`}. You still know her better than it does. Barely.` : "You picked the real Mara every time. You'd make a good friend."}</p>
          </div>
          <Link href="/consent" className="btn primary block">Build your own twin</Link>
          <button className="btn block" onClick={() => { setScore({ played: 0, fooled: 0 }); setFinished(false); setI((n) => n + 1); }}>Play 5 more</button>
        </section>
      )}
      {round && !finished && (
        <section className="stack" key={i}>
          <p className="label">{round.asker} asks Mara</p>
          <h2 className={s.q}>&ldquo;{round.question}&rdquo;</h2>
          {round.answers ? (
            <Guess answers={round.answers} humanIndex={round.guess === undefined ? undefined : round.humanIndex} guess={round.guess} onGuess={onGuess} humanName="Mara" />
          ) : (
            <Typing names={["Mara", "Mara's twin"]} />
          )}
          {round.guess !== undefined && (
            <div className="stack rise" style={{ marginTop: 8 }}>
              {score.played >= ROUNDS ? (
                <button className="btn primary block" onClick={() => setFinished(true)}>See your score</button>
              ) : (
                <button className="btn primary block" onClick={() => setI((n) => n + 1)}>Next question</button>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

// ---------- solo: you are the human, Theo is the friend ----------
function BeTheHuman({ onExit }: { onExit: () => void }) {
  const { twin } = useTwin();
  const [i, setI] = useState(0);
  const [mine, setMine] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ answers: [string, string]; humanIndex: 0 | 1; guess: 0 | 1 } | null>(null);
  const [score, setScore] = useState({ played: 0, fooled: 0 });
  if (!twin) return null;
  const q = FRIEND_QUESTIONS[i % FRIEND_QUESTIONS.length];

  async function submit(t: Twin) {
    const human = mine.trim();
    if (!human) return;
    setBusy(true);
    const d = await draft(t, q, { count: 1, lengthHint: words(human), kind: "answer" });
    let tw = d.drafts[0]?.text ?? "";
    if (!twinAnswerOk(human, tw)) tw = tw + " honestly";
    const hi = pickHumanIndex(Math.random);
    const answers: [string, string] = hi === 0 ? [human, tw] : [tw, human];
    // Theo knows how you text. He picks the answer that sounds more like you, with a little doubt.
    const sc = answers.map((a) => likeness(a, t.profile) + (Math.random() * 16 - 8));
    const g: 0 | 1 = sc[0] >= sc[1] ? 0 : 1;
    setResult({ answers, humanIndex: hi, guess: g });
    setScore((x) => ({ played: x.played + 1, fooled: x.fooled + (g !== hi ? 1 : 0) }));
    setBusy(false);
  }

  return (
    <div className="page stack-lg">
      <div className="spread">
        <button className="btn sm ghost" onClick={onExit}>Back to modes</button>
        {score.played > 0 && <span className="label">twin fooled {SEED_FRIEND.name} {score.fooled} of {score.played}</span>}
      </div>
      <section className="stack">
        <div className="row">
          <span className={s.avatar} aria-hidden>{SEED_FRIEND.avatar}</span>
          <p className="label" style={{ margin: 0 }}>{SEED_FRIEND.name} asks you</p>
        </div>
        <h2 className={s.q}>&ldquo;{q}&rdquo;</h2>
        {!result ? (
          <>
            <label htmlFor="theo-answer" className="sr-only">Your answer</label>
            <textarea id="theo-answer" className="field" rows={3} value={mine} onChange={(e) => setMine(e.target.value)} placeholder="answer the way you'd text it" maxLength={500} disabled={busy} />
            <button className="btn primary block" disabled={!mine.trim() || busy} onClick={() => submit(twin)}>
              {busy ? "Your twin is answering too…" : "Send my answer"}
            </button>
            <p className="small muted" style={{ margin: 0 }}>Your twin can&rsquo;t see your answer. It only gets a length hint so the lengths match.</p>
          </>
        ) : (
          <>
            <p className="small muted" style={{ margin: 0 }}>{SEED_FRIEND.name} picked {result.guess === 0 ? "A" : "B"} as the real {twin.name}.</p>
            <Guess answers={result.answers} humanIndex={result.humanIndex} guess={result.guess} humanName={twin.name} pickedBy={SEED_FRIEND.name}
              verdict={result.guess === result.humanIndex ? `${SEED_FRIEND.name} picked you.` : `${SEED_FRIEND.name} picked your twin.`} />
            <button className="btn primary block" onClick={() => { setResult(null); setMine(""); setI((n) => n + 1); }}>Next question</button>
          </>
        )}
      </section>
    </div>
  );
}

function Typing({ names }: { names: string[] }) {
  return (
    <div className="stack" aria-live="polite">
      {names.map((n, k) => (
        <div key={n} className={s.typing} style={{ animationDelay: `${k * 150}ms` }}>
          <span className="label">{k === 0 ? "A" : "B"}</span>
          <span className={s.dots}><span /><span /><span /></span>
        </div>
      ))}
      <p className="whisper">two of them are typing. one of them is not a person</p>
    </div>
  );
}
