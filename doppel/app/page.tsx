"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TopBar } from "@/components/Shell";
import { Avatar } from "@/components/Round";
import { Voiceprint } from "@/components/Voiceprint";
import { DEMO_SAMPLES, LANDING_ROUND } from "@/lib/seed";
import { averageFeatures } from "@/lib/voiceprint";

const ALEX_PRINT = averageFeatures(DEMO_SAMPLES.map((x) => x.text));
import { updateStats } from "@/lib/store";
import s from "./landing.module.css";

const STEPS = [
  { n: "1", title: "Feed it your texts", body: "Paste messages you sent, or drop in a WhatsApp chat export." },
  { n: "2", title: "Send the link", body: "Drop it in the group chat. Friends ask you anything." },
  { n: "3", title: "Can they tell?", body: "You and your twin both answer. They pick the real you." },
];

export default function Landing() {
  const r = LANDING_ROUND;
  // Which slot holds the real answer: shuffled per visit, after hydration.
  const [humanTop, setHumanTop] = useState(true);
  const [pick, setPick] = useState<"top" | "bottom" | null>(null);
  useEffect(() => { setHumanTop(Math.random() < 0.5); }, []);

  const top = humanTop ? r.human : r.twin;
  const bottom = humanTop ? r.twin : r.human;
  const fooled = pick !== null && (pick === "top") !== humanTop;

  function choose(p: "top" | "bottom") {
    if (pick) return;
    setPick(p);
    const f = (p === "top") !== humanTop;
    updateStats((st) => ({ ...st, soloRounds: st.soloRounds + 1, soloFooled: st.soloFooled + (f ? 1 : 0) }));
  }

  return (
    <>
      <TopBar />
      <main id="main" className={s.page}>
        <section className={s.hero}>
          <div className={s.copy}>
            <h1 className="display">Which one is <em>really</em> you?</h1>
            <p className={s.sub}>Doppel learns how you text. Friends ask a question, you and your twin answer, they guess.</p>
            <div className={s.ctas}>
              <Link href="/play" className="btn primary lg">Play a round</Link>
              <Link href="/build" className="btn ghost lg">Build my twin</Link>
            </div>
          </div>

          <div className={s.stage}>
            <figure className={s.photo}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/alexdouble.webp" alt="Alex at a Halloween party, and a see-through double of Alex behind him" width={800} height={800} />
              <figcaption>Alex, and Alex</figcaption>
            </figure>
            <div className={s.card} aria-labelledby="try-q">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={s.sticker} src="/img/clay-twins.webp" alt="" width={84} height={84} />
              <div className={s.who}><Avatar name={r.asker} /> <span><strong>{r.asker}</strong> asked Alex</span></div>
              <h2 id="try-q" className={s.q}>What&rsquo;s your go-to karaoke song?</h2>
              {[top, bottom].map((t, i) => {
                const isHuman = (i === 0) === humanTop;
                return (
                  <div key={i} className={`bubble ${pick ? (isHuman ? "me" : "tw") : "nt"} ${s.msg}`}>
                    {t}
                    {pick && <span className={s.by}> · {isHuman ? "Alex" : "the twin"}</span>}
                  </div>
                );
              })}
              {!pick ? (
                <>
                  <p className={s.ask}>Which one did Alex really send?</p>
                  <div className={s.which}>
                    <button className="btn" onClick={() => choose("top")}>Top one</button>
                    <button className="btn dark" onClick={() => choose("bottom")}>Bottom one</button>
                  </div>
                </>
              ) : (
                <div className={`${s.result} rise`} role="status">
                  <p className={s.verdict}>{fooled ? <>You picked <em className="tw">the twin.</em></> : <>You found the real Alex.</>}</p>
                  <Link href="/play" className="btn primary block">{fooled ? "Get it back: 5 more rounds" : "Try 5 harder ones"}</Link>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className={s.how} aria-labelledby="how-h">
          <h2 id="how-h" className="title">Your twin, in your group chat.</h2>
          <ol className={s.steps}>
            {STEPS.map((x) => (
              <li key={x.n} className={s.step}>
                <span className={s.stepN}>{x.n}</span>
                <strong>{x.title}</strong>
                <span className="muted">{x.body}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className={s.printRow}>
          <div className={s.printArt} aria-hidden>
            <Voiceprint features={ALEX_PRINT} size={170} weight={1} />
          </div>
          <div className="stack">
            <h2 className="title">Every texter leaves a <em>print.</em></h2>
            <p className="lede">Lowercase or capitals, full stops, how you laugh. Your twin copies the print. The closer it gets, the harder you are to find.</p>
            <div className={s.ctas}>
              <Link href="/build" className="btn primary lg">Build my twin</Link>
            </div>
            <p className="small muted" style={{ margin: 0 }}>Free. No account. Your twin is saved in this browser.</p>
          </div>
        </section>

        <footer className={s.foot}>
          <span>Doppel</span>
          <Link href="/settings">Your data</Link>
        </footer>
      </main>
    </>
  );
}
