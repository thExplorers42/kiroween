"use client";
import Link from "next/link";
import { useState } from "react";
import { Guess } from "@/components/Guess";
import { Plate } from "@/components/Plate";
import { SpiritPortrait } from "@/components/SpiritPortrait";
import { useTwin } from "@/lib/store";
import { LANDING_ROUND } from "@/lib/seed";
import s from "./landing.module.css";

const ARC = [
  { when: "Day 1", what: "It drafts when you ask." },
  { when: "Then", what: "It offers drafts you didn’t ask for." },
  { when: "Then", what: "It starts typing before you finish reading." },
  { when: "Then", what: "Your friends pick it as the real you." },
];

export default function Landing() {
  const { twin } = useTwin();
  const [guess, setGuess] = useState<0 | 1 | undefined>();
  const r = LANDING_ROUND;

  return (
    <main id="main" className={s.page}>
      <header className={s.top}>
        <span className={s.logo}>Doppel<span className={s.logoGhost} aria-hidden>Doppel</span></span>
        {twin ? (
          <Link href="/draft" className="btn sm ghost">Open your twin</Link>
        ) : (
          <Link href="/play" className="btn sm ghost">Play the demo</Link>
        )}
      </header>

      <section className={s.hero}>
        <div className={s.heroText}>
          <h1 className="display">
            Feed it your words.<br />
            <em className={s.em}>It learns to be you.</em>
          </h1>
          <div className={s.ledeRow}>
            <p className="lede">Then your friends have to guess which one is real. Mara&rsquo;s twin learned from 200 of her texts. Try it.</p>
            <div className={s.miniPortrait} aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/specimen/spirit.jpg" alt="" />
            </div>
          </div>
        </div>
        <div className={s.heroPortrait}>
          <SpiritPortrait presence={60} print caption="A sitter, and something behind them" />
        </div>
      </section>

      <section className={`card ${s.trial}`} aria-labelledby="trial-q">
        <div className="card-head">
          <span className="label">{r.asker} asked Mara</span>
          <span className="tag spirit">one is the twin</span>
        </div>
        <h2 id="trial-q" className={s.q}>&ldquo;{r.question}&rdquo;</h2>
        <Guess
          answers={r.answers}
          humanIndex={guess === undefined ? undefined : r.humanIndex}
          guess={guess}
          onGuess={setGuess}
          humanName="Mara"
          twinBy="gpt-5.4-mini"
        />
        {guess !== undefined && (
          <div className={`${s.after} rise`}>
            <div className="row wrap">
              <Link href="/play" className="btn primary">Play five rounds</Link>
              <Link href="/consent" className="btn">Build your twin</Link>
            </div>
          </div>
        )}
      </section>

      <section className={s.section}>
        <h2 className="title">Replies that still sound like you, on the days you can&rsquo;t write them.</h2>
        <p className="muted">
          For people who owe a lot of messages: busy people answering everything at midnight, non-native writers who
          already have a voice in English, people with RSI or low-energy days. Paste a message, get three drafts in
          your voice, each scored for how much it sounds like you.
        </p>
      </section>

      <section className={s.section}>
        <h2 className="title">The twin that takes your place</h2>
        <ol className={s.arc}>
          {ARC.map((a, i) => (
            <li key={i}><span className={s.when}>{a.when}</span><span>{a.what}</span></li>
          ))}
        </ol>
        <div className={s.arcPortrait}><SpiritPortrait presence={45} caption="The double steps closer as the meter climbs" /></div>
        <p className="muted small" style={{ margin: 0 }}>A replacement meter keeps count across sessions.</p>
      </section>

      <section className={s.section}>
        <h2 className="title">Seven organs, stitched together</h2>
        <p className="muted" style={{ margin: 0 }}>Each organ is one technology. They light up when they work.</p>
        <Plate />
      </section>

      <section className={s.section}>
        <h2 className="title">Rules it keeps</h2>
        <ul className={s.rules}>
          <li>Only your own writing. You confirm it before anything is read.</li>
          <li>Your twin lives in this browser. The server sees one request at a time and forgets it.</li>
          <li>Anything the twin writes for others carries a label.</li>
          <li>Stock voices only. It will not clone yours.</li>
          <li>One tap deletes everything, including game rooms you host.</li>
        </ul>
      </section>

      <section className={`${s.section} ${s.cta}`}>
        <Link href="/consent" className="btn primary block">Build your twin</Link>
        <Link href="/play" className="btn block">Play &ldquo;Who&rsquo;s real?&rdquo; with Mara</Link>
        <p className="small muted" style={{ textAlign: "center", margin: "4px 0 0" }}>No account. Nothing to install.</p>
      </section>

      <footer className={s.foot}>
        <span className="label">Kiroween 2026 · Frankenstein</span>
        <Link href="/settings" className={s.footLink}>Privacy and delete</Link>
      </footer>
    </main>
  );
}
