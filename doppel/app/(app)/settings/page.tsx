"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getRooms, useConsent, useHydrated, useTwin, wipeAll } from "@/lib/store";

export default function Settings() {
  const router = useRouter();
  const ready = useHydrated();
  const { twin } = useTwin();
  const { consent } = useConsent();
  const [state, setState] = useState<"idle" | "wiping" | "done">("idle");
  const [deleted, setDeleted] = useState(0);
  const roomCount = ready ? Object.keys(getRooms()).length : 0;
  const vecCount = twin?.vectors ? Object.keys(twin.vectors).length : 0;

  async function wipe() {
    setState("wiping");
    const r = await wipeAll();
    setDeleted(r.roomsDeleted);
    setState("done");
  }

  return (
    <div className="page stack-lg">
      <div className="stack">
        <p className="label phos">Your data</p>
        <h1 className="title">What Doppel holds, and where.</h1>
      </div>

      <section className="card stack">
        <span className="label">On this device</span>
        <ul className="small" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          <li>{twin ? `${twin.samples.length} messages${twin.demo ? " (Mara's demo twin)" : ""}` : "No twin"}</li>
          <li>{vecCount ? `${vecCount} memory vectors` : "No memory vectors"}</li>
          <li>{twin ? "Style profile and voice description" : "No style profile"}</li>
          <li>{consent ? `Consent given ${new Date(consent.at).toLocaleString()}` : "No consent recorded"}</li>
          <li>Replacement meter and game scores</li>
        </ul>
      </section>

      <section className="card stack">
        <span className="label">On the server</span>
        <ul className="small" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          <li>{roomCount ? `${roomCount} game ${roomCount === 1 ? "room" : "rooms"} you host. Each holds your style numbers and 20 of your messages, and deletes itself 24 hours after it opened.` : "No game rooms."}</li>
          <li>Drafts, voice notes and read-alouds are processed once and not stored. Message text is never logged.</li>
          <li>A hashed copy of your IP address, for rate limits. It resets daily.</li>
        </ul>
      </section>

      <section className="card amber stack">
        <span className="label amber">Delete everything</span>
        {state !== "done" ? (
          <>
            <p className="small" style={{ margin: 0 }}>One tap removes your twin, its memory, your consent, your scores, and every room you host. There is no undo.</p>
            <button className="btn danger block" onClick={wipe} disabled={state === "wiping" || !ready}>
              {state === "wiping" ? "Deleting…" : "Delete my twin and all data"}
            </button>
          </>
        ) : (
          <>
            <p style={{ margin: 0 }} role="status">Gone. {deleted ? `${deleted} ${deleted === 1 ? "room" : "rooms"} deleted on the server. ` : ""}Nothing of yours is left here.</p>
            <button className="btn block" onClick={() => router.push("/")}>Back to the start</button>
          </>
        )}
      </section>

      <section className="stack small muted">
        <p style={{ margin: 0 }}>Models: gpt-5.4-mini writes, text-embedding-3-small remembers, gpt-4o-transcribe-diarize listens, gpt-4o-mini-tts reads aloud in stock voices. All run on Azure AI Foundry. When they are unavailable, deterministic stand-ins built from your own phrases take over, and the organ strip marks them.</p>
        <p style={{ margin: 0 }}>Doppel is for your own writing. <Link href="/consent">Read the three rules again</Link>.</p>
      </section>
    </div>
  );
}
