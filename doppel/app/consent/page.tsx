"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { setConsent, useConsent } from "@/lib/store";
import s from "./consent.module.css";

const TERMS = [
  {
    id: "own",
    title: "It's my own writing.",
    body: "Messages I sent, notes I wrote, voice notes where I pick my own voice. Not someone else's chats, not a person I want to imitate.",
  },
  {
    id: "label",
    title: "My twin's words stay labelled.",
    body: "When I copy a draft or my twin answers in a game, it is marked as written by Doppel. I won't let it talk to people as me without them knowing.",
  },
  {
    id: "local",
    title: "I know where it lives.",
    body: "The twin is stored in this browser only. To write a draft, the server gets a small brief (my style numbers and about 14 of my messages), uses it once and keeps nothing. A game room keeps its brief for 24 hours at most. One tap in Settings deletes all of it.",
  },
] as const;

export default function Consent() {
  const router = useRouter();
  const { consent } = useConsent();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const all = TERMS.every((t) => checked[t.id]);

  return (
    <div className={s.page}>
      <Link href="/" className="label" style={{ textDecoration: "none" }}>← Doppel</Link>
      <div className="stack" style={{ marginTop: 22 }}>
        <p className="label phos">Before the twin wakes up</p>
        <h1 className="title">Three things you agree to.</h1>
        <p className="muted" style={{ margin: 0 }}>
          A twin that writes like you is useful, and a little dangerous. These are the rules it runs on.
        </p>
      </div>
      <div className={s.terms}>
        {TERMS.map((t, i) => (
          <label key={t.id} className={`${s.term} ${checked[t.id] ? s.on : ""}`}>
            <input
              type="checkbox"
              checked={!!checked[t.id]}
              onChange={(e) => setChecked((c) => ({ ...c, [t.id]: e.target.checked }))}
            />
            <span className={s.box} aria-hidden>{checked[t.id] ? "✓" : String(i + 1)}</span>
            <span>
              <strong className={s.tt}>{t.title}</strong>
              <span className={s.tb}>{t.body}</span>
            </span>
          </label>
        ))}
      </div>
      <div className={s.foot}>
        <button
          className="btn primary block"
          disabled={!all}
          onClick={() => { setConsent({ at: Date.now(), ownWriting: true, labelling: true }); router.push("/feed"); }}
        >
          {all ? "Agree and feed it" : `Tick all three to continue`}
        </button>
        {consent && <p className="small muted" style={{ margin: 0, textAlign: "center" }}>You agreed on {new Date(consent.at).toLocaleDateString()}. <Link href="/feed">Go to Feed</Link></p>}
        <Link href="/play" className="btn ghost block">Just play the demo instead</Link>
      </div>
    </div>
  );
}
