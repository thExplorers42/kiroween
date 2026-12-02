"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { draft, getDemoTwin } from "@/lib/client";
import { positionDeck, twinAnswerOk } from "@/lib/game";
import { likeness } from "@/lib/style";
import { averageFeatures } from "@/lib/voiceprint";
import { updateStats, useTwin } from "@/lib/store";
import { LANDING_ROUND, SOLO_ROUNDS } from "@/lib/seed";
import { Asked, BothTyping, Pair, Progress, Verdict } from "@/components/Round";
import { ShareButton } from "@/components/Share";
import s from "./play.module.css";

const ROUNDS = 5;
const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

type Round = { question: string; asker: string; human: string; answers: [string, string] | null; humanIndex: 0 | 1; guess?: 0 | 1 };

function shuffled<T>(a: T[]): T[] {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

/** Solo "Spot the real Alex": five questions, Alex answered them, the twin answers live. */
export default function Play() {
  const alex = useMemo(() => getDemoTwin(), []);
  const { twin } = useTwin();
  const own = twin && !twin.demo ? twin : null;
  const alexPrint = useMemo(() => averageFeatures(alex.samples.map((x) => x.text)), [alex]);
  const [game, setGame] = useState(0);
  const [deck, setDeck] = useState<typeof SOLO_ROUNDS>([]);
  const [slots, setSlots] = useState<(0 | 1)[]>([]);
  const [i, setI] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const prefetch = useRef(new Map<string, Promise<string>>());
  const seen = useRef(new Set<string>());
  const topRef = useRef<HTMLDivElement>(null);
  const done = results.length >= ROUNDS && round?.guess !== undefined;
  const [finished, setFinished] = useState(false);

  // A fresh deck and fresh positions for each game (after hydration, so it differs per visit).
  useEffect(() => {
    // "Play 5 more" deals questions you haven't had yet, until the pool runs out.
    let pool = SOLO_ROUNDS.filter((r) => r.question !== LANDING_ROUND.question && !seen.current.has(r.question));
    if (pool.length < ROUNDS) { seen.current.clear(); pool = SOLO_ROUNDS.filter((r) => r.question !== LANDING_ROUND.question); }
    const d = shuffled(pool).slice(0, ROUNDS);
    d.forEach((r) => seen.current.add(r.question));
    setDeck(d);
    setSlots(positionDeck(ROUNDS, Math.random));
    setI(0); setResults([]); setFinished(false); setRound(null);
  }, [game]);

  const twinAnswer = useCallback((q: (typeof SOLO_ROUNDS)[number]) => {
    const key = q.question;
    if (!prefetch.current.has(key)) {
      prefetch.current.set(key, draft(alex, q.question, { count: 1, lengthHint: words(q.human), kind: "answer" }).then((d) => {
        const t = (d.drafts[0]?.text ?? "").trim();
        return twinAnswerOk(q.human, t) ? t : `${t} tbh`.trim();
      }));
    }
    return prefetch.current.get(key)!;
  }, [alex]);

  useEffect(() => {
    if (!deck.length || i >= deck.length) return;
    const q = deck[i];
    const hi = slots[i] ?? 0;
    setRound({ question: q.question, asker: q.asker, human: q.human, answers: null, humanIndex: hi });
    let live = true;
    twinAnswer(q).then((t) => {
      if (!live) return;
      const pair: [string, string] = hi === 0 ? [q.human, t] : [t, q.human];
      setRound((cur) => (cur && cur.question === q.question ? { ...cur, answers: pair } : cur));
      if (deck[i + 1]) twinAnswer(deck[i + 1]); // warm the next one
    });
    return () => { live = false; };
  }, [i, deck, slots, twinAnswer]);

  function onGuess(g: 0 | 1) {
    if (!round || round.guess !== undefined) return;
    const fooled = g !== round.humanIndex;
    setRound({ ...round, guess: g });
    setResults((r) => [...r, fooled]);
    updateStats((st) => ({ ...st, soloRounds: st.soloRounds + 1, soloFooled: st.soloFooled + (fooled ? 1 : 0) }));
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function next() {
    if (done) { setFinished(true); }
    else setI((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const fooledCount = results.filter(Boolean).length;
  const url = typeof window !== "undefined" ? `${window.location.origin}/play` : "https://kiroween-doppel.vercel.app/play";

  if (finished) {
    return (
      <div className="page wide stack-lg">
        <div className={s.final}>
          <div className="stack">
            <Progress results={results} total={ROUNDS} />
            <h1 className="display">
              {fooledCount === 0 ? <>You found Alex every time.</> : <>The twin fooled you <em>{fooledCount} of {ROUNDS}.</em></>}
            </h1>
            <p className="lede">{fooledCount >= 3 ? "To you, the copy is more Alex than Alex." : fooledCount >= 1 ? "You know Alex better than the twin does. Barely." : "Now see if your friends can tell you from yours."}</p>
          </div>
          <div className={`card ${s.next}`}>
            {own ? (
              <>
                <h2 className={s.nextH}>Now try it on <em className="tw">your</em> friends.</h2>
                <p className="muted" style={{ margin: 0 }}>Open a room for {own.name}&rsquo;s twin and send the link to the group chat.</p>
                <Link href="/friends" className="btn primary lg block">Play with friends</Link>
              </>
            ) : (
              <>
                <h2 className={s.nextH}>Now make one of <em className="tw">you.</em></h2>
                <p className="muted" style={{ margin: 0 }}>Paste some texts you sent. Two minutes. Then send it to the group chat.</p>
                <Link href="/build" className="btn primary lg block">Build my twin</Link>
              </>
            )}
            <button className="btn block" onClick={() => setGame((g) => g + 1)}>Play 5 more</button>
          </div>
        </div>
        <section className="stack">
          <h2 className="label">Challenge a friend</h2>
          <ShareButton url={url} text={`Alex's twin fooled me ${fooledCount} of ${ROUNDS} times. Can you spot the real Alex?`} label="Send my score" className="btn dark" />
        </section>
      </div>
    );
  }

  if (!round) return <div className="page wide"><BothTyping name="Alex" /></div>;
  const revealed = round.guess !== undefined && round.answers;
  const fooled = revealed ? round.guess !== round.humanIndex : false;
  const match: [number, number] | undefined = revealed && round.answers ? [likeness(round.answers[0], alex.profile), likeness(round.answers[1], alex.profile)] : undefined;

  return (
    <div className="page wide stack-lg" ref={topRef}>
      <div className={s.head}>
        <Asked asker={round.asker} name="Alex" />
        <Progress results={results} total={ROUNDS} />
      </div>
      {!revealed && <h1 className={s.q}>{cap(round.question)}?</h1>}

      {revealed && round.answers && (
        <Verdict
          key={round.question}
          fooled={fooled}
          picker="You"
          humanName="Alex"
          twinMatch={match?.[round.humanIndex === 0 ? 1 : 0]}
          photo={fooled}
          print={alexPrint}
        />
      )}

      {round.answers ? (
        <>
          {revealed && <p className={s.qSmall}>{round.asker} asked: {round.question}?</p>}
          <Pair
            answers={round.answers}
            humanName="Alex"
            onGuess={onGuess}
            reveal={round.guess !== undefined ? { humanIndex: round.humanIndex, guess: round.guess, match } : undefined}
          />
        </>
      ) : (
        <BothTyping name="Alex" />
      )}

      {revealed && (
        <div className={s.bar}>
          <button className="btn primary lg block" onClick={next}>{done ? "See my score" : "Next question"}</button>
        </div>
      )}
    </div>
  );
}

const cap = (q: string) => q.charAt(0).toUpperCase() + q.slice(1);
