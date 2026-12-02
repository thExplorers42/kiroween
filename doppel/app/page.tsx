"use client";
import Link from "next/link";
import { useState } from "react";
import { Guess } from "@/components/Guess";
import { ORGANS } from "@/lib/organs";
import { useTwin } from "@/lib/store";
import { LANDING_ROUND } from "@/lib/seed";
import s from "./landing.module.css";

export default function Landing() {
  const { twin } = useTwin();
  const [guess, setGuess] = useState<0 | 1 | undefined>();
  const r = LANDING_ROUND;

  return (
    <div className={s.page}>
      <header className={s.top}>
        <span className={s.logo}>DOPPEL</span>
        {twin ? (
          <Link href="/draft" className="btn sm ghost">Open your twin</Link>
        ) : (
          <Link href="/play" className="btn sm ghost">Play the demo</Link>
        )}
      </header>

      <section className={s.hero}>
        <p className="label phos flicker">Specimen 001 · writing-voice twin</p>
        <h1 className="display">
          Feed it your words.<br />
          <em className={s.em}>It learns to be you.</em>
        </h1>
        <p className="lede">Then your friends have to guess which one is real.</p>
      </section>

      <section className={`card ${s.trial}`} aria-labelledby="trial-q">
        <span className="tick tl" /><span className="tick br" />
        <div className="card-head">
          <span className="label">{r.asker} asked Mara</span>
          <span className="tag phos">one is a machine</span>
        </div>
        <p id="trial-q" className={s.q}>&ldquo;{r.question}&rdquo;</p>
        <Guess
          answers={r.answers}
          humanIndex={guess === undefined ? undefined : r.humanIndex}
          guess={guess}
          onGuess={setGuess}
          humanName="Mara"
        />
        {guess !== undefined && (
          <div className={`${s.after} rise`}>
            <p className="muted small" style={{ margin: 0 }}>
              Mara&rsquo;s twin was built from 200 of her texts. Yours takes about two minutes.
            </p>
            <div className="row wrap">
              <Link href="/play" className="btn primary">Play more rounds</Link>
              <Link href="/consent" className="btn">Build your twin</Link>
            </div>
          </div>
        )}
      </section>

      <section className={s.section}>
        <p className="label">What it is for</p>
        <h2 className="title">Replies that still sound like you, on the days you can&rsquo;t write them.</h2>
        <p className="muted">
          For people who owe a lot of messages: busy people batching replies at midnight, non-native writers who
          already have a voice in English, people with RSI or low-energy days. Paste a message, get three drafts in
          your voice, each scored for how much it sounds like you.
        </p>
      </section>

      <section className={s.section}>
        <p className="label">How the twin is stitched together</p>
        <ol className={s.organs}>
          {ORGANS.map((o, i) => (
            <li key={o.id} className={s.organ}>
              <span className={s.idx}>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontWeight: 500 }}>{o.name}</strong>
                  <span className="label">{o.tech}</span>
                </div>
                <div className="small muted">{o.job}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={s.section}>
        <p className="label">Rules it keeps</p>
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
        <p className="small muted" style={{ textAlign: "center", margin: "4px 0 0" }}>
          No account. Nothing to install.
        </p>
      </section>

      <footer className={s.foot}>
        <span className="label">Kiroween 2026 · Frankenstein</span>
        <Link href="/settings" className="label" style={{ textDecoration: "none" }}>Privacy and delete</Link>
      </footer>
    </div>
  );
}
