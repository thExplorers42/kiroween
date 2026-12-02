"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getRooms, useHydrated, useTwin, wipeAll } from "@/lib/store";

export default function Settings() {
  const router = useRouter();
  const ready = useHydrated();
  const { twin } = useTwin();
  const own = twin && !twin.demo ? twin : null;
  const [state, setState] = useState<"idle" | "confirm" | "wiping" | "done">("idle");
  const [failed, setFailed] = useState(0);
  const roomCount = ready ? Object.keys(getRooms()).length : 0;

  async function wipe() {
    setState("wiping");
    const r = await wipeAll();
    setFailed(r.roomsFailed);
    setState("done");
  }

  return (
    <div className="page stack-lg" style={{ paddingTop: 24 }}>
      <h1 className="title">Your data</h1>

      <section className="card stack">
        <h2 className="label">On this device</h2>
        <p style={{ margin: 0 }}>{own ? `${own.name}'s twin, built from ${own.samples.length} of your messages, and your game scores.` : "No twin yet. Just your game scores, if you've played."}</p>
      </section>

      <section className="card stack">
        <h2 className="label">While you play</h2>
        <p style={{ margin: 0 }}>
          {roomCount ? `You host ${roomCount} game ${roomCount === 1 ? "room" : "rooms"}. ` : ""}
          A game room holds a short sample of your messages so your twin can answer. It deletes itself 24 hours after it opens. Nothing you type is kept anywhere else.
        </p>
      </section>

      <section className="card stack">
        <h2 className="label" style={{ color: "var(--danger)" }}>Delete everything</h2>
        {state !== "done" ? (
          <>
            <p style={{ margin: 0 }}>Removes your twin, your scores and every room you host. There&rsquo;s no undo.</p>
            {state === "idle" ? (
              <button className="btn danger" style={{ alignSelf: "flex-start" }} onClick={() => setState("confirm")} disabled={!ready}>{own ? "Delete my twin" : "Delete everything"}</button>
            ) : (
              <div className="row wrap">
                <button className="btn danger" onClick={wipe} disabled={state === "wiping"}>{state === "wiping" ? "Deleting…" : "Yes, delete everything"}</button>
                <button className="btn ghost" onClick={() => setState("idle")} disabled={state === "wiping"}>Keep it</button>
              </div>
            )}
          </>
        ) : (
          <>
            <p style={{ margin: 0 }} role="status">Done. Nothing of yours is left here.{failed ? ` ${failed} ${failed === 1 ? "room" : "rooms"} couldn't be reached and will close by themselves within 24 hours.` : ""}</p>
            <button className="btn primary" style={{ alignSelf: "flex-start" }} onClick={() => router.push("/")}>Back to the start</button>
          </>
        )}
      </section>

      <p className="small muted" style={{ margin: 0 }}>Doppel is for your own messages only. <Link href="/">Home</Link></p>
    </div>
  );
}
