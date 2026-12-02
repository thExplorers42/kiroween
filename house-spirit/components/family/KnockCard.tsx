"use client";

import { useEffect, useRef, useState } from "react";
import type { HouseState } from "@/lib/house";
import { RELATIONS, type Relation } from "@/lib/types";
import { formatTime } from "@/lib/client/format";

const SENDER_KEY = "house-spirit:sender";

const RELATION_LABEL: Record<Relation, string> = {
  daughter: "Daughter",
  son: "Son",
  granddaughter: "Granddaughter",
  grandson: "Grandson",
  niece: "Niece",
  nephew: "Nephew",
  friend: "Friend",
  family: "Family",
};

function countdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Knock: ask the spirit to check that the elder is alright. Shares the sender name with the message form. */
export function KnockCard({ data, onState }: { data: HouseState; onState: (s: HouseState) => void }) {
  const { house, status } = data;
  const [relation, setRelation] = useState<Relation>(house.familyRelation ?? "family");
  const [fromName, setFromName] = useState(house.familyName);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  // The server clock may run ahead in a demo, so the countdown is measured from the server's "now".
  const base = useRef({ serverNow: Date.parse(status.now), localAt: Date.now() });

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SENDER_KEY) || "null");
      if (saved && typeof saved.fromName === "string" && saved.fromName) setFromName(saved.fromName);
      if (saved && RELATIONS.includes(saved.relation)) setRelation(saved.relation);
    } catch {
      /* nothing saved */
    }
  }, []);

  useEffect(() => {
    base.current = { serverNow: Date.parse(status.now), localAt: Date.now() };
    setTick((n) => n + 1);
  }, [status.now]);

  const allowedAt = status.knockNextAllowedAt ? Date.parse(status.knockNextAllowedAt) : null;
  const remaining = allowedAt === null ? 0 : Math.max(0, Math.ceil((allowedAt - (base.current.serverNow + (Date.now() - base.current.localAt))) / 1000));

  // Re-render each second while the cooldown runs, so the button enables itself without a reload.
  useEffect(() => {
    if (allowedAt === null) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [allowedAt]);
  void tick;

  const cooling = remaining > 0;
  const k = status.knock;
  const name = fromName.trim();

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || cooling || !name) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/household/${house.id}/knock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromName: name, relation }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 429 && body?.retryAfterSec) {
        throw new Error(`Please wait ${countdown(body.retryAfterSec)} before knocking again.`);
      }
      if (!res.ok || !body) throw new Error(body?.error || "The knock did not go through. Try again.");
      try {
        localStorage.setItem(SENDER_KEY, JSON.stringify({ fromName: name, relation }));
      } catch {
        /* fine */
      }
      onState(body as HouseState);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The knock did not go through. Try again.");
    } finally {
      setSending(false);
    }
  };

  let line = `Tap Knock to ask ${house.spiritName} to check in with ${house.elderName}.`;
  if (k) {
    const sent = formatTime(k.at, house.tz);
    if (k.state === "answered" && k.answeredAt) {
      line = `Replied at ${formatTime(k.answeredAt, house.tz)}, by ${k.via === "voice" ? "voice" : "button"}.`;
    } else if (k.state === "expired") {
      line = "No reply. The knock expired after 2 hours.";
    } else if (k.state === "unanswered") {
      line = `Knock sent at ${sent}. No answer yet after ${k.ageMin} minutes.`;
    } else {
      line = `Knock sent at ${sent}. Waiting for a reply.`;
    }
  }
  const offlineNote =
    k && (k.state === "waiting" || k.state === "unanswered") && !status.deviceOnline
      ? `The machine is offline. ${house.spiritName} will say the knock when the machine reconnects.`
      : null;

  return (
    <section className="card section" aria-labelledby="knock-title">
      <div className="section-head">
        <h2 id="knock-title">Knock</h2>
      </div>
      <p className="section-intro">
        {house.spiritName} tells {house.elderName} that you are knocking and asks if all is well. The big button on the
        machine becomes &ldquo;I am fine&rdquo;.
      </p>
      <form className="msgform" onSubmit={send}>
        <div className="msgform-row">
          <div className="field">
            <label htmlFor="knock-relation">Who you are to {house.elderName}</label>
            <select id="knock-relation" className="input" value={relation} onChange={(e) => setRelation(e.target.value as Relation)}>
              {RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {RELATION_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="knock-name">Your name</label>
            <input id="knock-name" className="input" value={fromName} maxLength={40} onChange={(e) => setFromName(e.target.value)} />
          </div>
        </div>
        <div className="btnrow">
          <button type="submit" className="btn btn-primary" disabled={sending || cooling || !name}>
            {sending ? "Knocking" : cooling ? `Knock again in ${countdown(remaining)}` : "Knock"}
          </button>
        </div>
      </form>
      <p className="hint" role="status" aria-live="polite">
        {line}
      </p>
      {offlineNote && <p className="hint">{offlineNote}</p>}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <p className="hint">A knock is not an emergency service. Reminders do not replace a carer or medical advice.</p>
    </section>
  );
}
