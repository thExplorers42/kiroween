"use client";

import { useCallback, useEffect, useState } from "react";
import type { HouseState } from "@/lib/house";
import { RELATIONS, type FamilyMessage, type Relation } from "@/lib/types";
import { DICTS } from "@/lib/i18n";
import { clock, formatWhen, relativeTime } from "@/lib/client/format";
import { VoiceRecorder, type Clip } from "./VoiceRecorder";

const SENDER_KEY = "house-spirit:sender";
const MAX_TEXT = 500;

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

export function LeaveMessage({ data, onSent }: { data: HouseState; onSent: () => void }) {
  const { house } = data;
  const code = house.id;
  const [relation, setRelation] = useState<Relation>(house.familyRelation ?? "family");
  const [fromName, setFromName] = useState(house.familyName);
  const [text, setText] = useState("");
  const [clip, setClip] = useState<Clip | null>(null);
  const [reset, setReset] = useState(0);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!result?.ok) return;
    const t = setTimeout(() => setResult(null), 6000);
    return () => clearTimeout(t);
  }, [result]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SENDER_KEY) || "null");
      if (saved && typeof saved.fromName === "string" && saved.fromName) setFromName(saved.fromName);
      if (saved && RELATIONS.includes(saved.relation)) setRelation(saved.relation);
    } catch {
      /* nothing saved */
    }
  }, []);

  const onClip = useCallback((c: Clip | null) => setClip(c), []);

  const canSend = !sending && (text.trim().length > 0 || clip !== null);
  const spoken = DICTS[house.lang]?.relation[relation];

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setSending(true);
    setResult(null);
    try {
      let res: Response;
      if (clip) {
        const form = new FormData();
        form.set("fromName", fromName.trim());
        form.set("relation", relation);
        form.set("text", text.trim());
        form.set("durationSec", String(clip.sec));
        const ext = clip.blob.type.includes("mp4") ? "m4a" : clip.blob.type.includes("ogg") ? "ogg" : "webm";
        form.set("audio", clip.blob, `message.${ext}`);
        res = await fetch(`/api/household/${code}/messages`, { method: "POST", body: form });
      } else {
        res = await fetch(`/api/household/${code}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fromName: fromName.trim(), relation, text: text.trim() }),
        });
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "The message did not send. Try again.");
      try {
        localStorage.setItem(SENDER_KEY, JSON.stringify({ fromName: fromName.trim(), relation }));
      } catch {
        /* fine */
      }
      setText("");
      setClip(null);
      setReset((n) => n + 1);
      setResult({ ok: true, text: `Sent. It is waiting on ${possessiveName(house.elderName)} phone as a treat.` });
      onSent();
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : "The message did not send. Try again." });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card section" id="note" aria-labelledby="msg-title">
      <div className="section-head">
        <h2 id="msg-title">Leave a note</h2>
      </div>
      <p className="section-intro">
        Record your voice or type a few words. It arrives on {possessiveName(house.elderName)} phone as a treat, and the spirit reads or plays it with one tap.
      </p>
      <form className="msgform" onSubmit={send}>
        <div className="msgform-row">
          <div className="field">
            <label htmlFor="msg-relation">Who you are to {house.elderName}</label>
            <select
              id="msg-relation"
              className="input"
              value={relation}
              onChange={(e) => setRelation(e.target.value as Relation)}
            >
              {RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {RELATION_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="msg-name">Your name</label>
            <input
              id="msg-name"
              className="input"
              value={fromName}
              maxLength={40}
              autoComplete="given-name"
              onChange={(e) => setFromName(e.target.value)}
            />
          </div>
        </div>
        {spoken && house.lang !== "en" && (
          <p className="hint">
            The spirit will say it is from <span lang={house.lang}>&ldquo;{spoken}&rdquo;</span>.
          </p>
        )}
        <div className="field">
          <label htmlFor="msg-text">Message</label>
          <textarea
            id="msg-text"
            className="input textarea"
            rows={3}
            maxLength={MAX_TEXT}
            value={text}
            placeholder={`Hi ${house.elderName}, I'll call on Sunday.`}
            aria-describedby="msg-count"
            onChange={(e) => setText(e.target.value)}
          />
          <p id="msg-count" className="hint counter">
            {text.length} / {MAX_TEXT}
          </p>
        </div>

        <VoiceRecorder onClip={onClip} resetSignal={reset} disabled={sending} />

        <div className="msgform-send">
          <button type="submit" className="btn btn-primary" disabled={!canSend}>
            {sending ? "Sending" : clip ? "Send voice message" : "Send message"}
          </button>
          <p className={result && !result.ok ? "form-error" : "form-ok"} role="status" aria-live="polite">
            {result?.text ?? ""}
          </p>
        </div>
      </form>

      <h3 className="subhead">Recent messages</h3>
      <MessageList data={data} />
    </section>
  );
}

function possessiveName(name: string) {
  return `${name}'s`;
}

function MessageList({ data }: { data: HouseState }) {
  const { messages, house, status } = data;
  if (messages.length === 0) {
    return <p className="empty muted">No notes yet.</p>;
  }
  return (
    <ul className="msglist">
      {messages.map((m) => (
        <MessageItem key={m.id} m={m} code={house.id} tz={house.tz} now={status.now} />
      ))}
    </ul>
  );
}

function MessageItem({ m, code, tz, now }: { m: FamilyMessage; code: string; tz: string; now: string }) {
  const from = [m.fromName, m.relation !== "family" || !m.fromName ? RELATION_LABEL[m.relation].toLowerCase() : null]
    .filter(Boolean)
    .join(", ");
  return (
    <li className="msg">
      <div className="msg-head">
        <span className="msg-from">{from || "Family"}</span>
        <span className="muted msg-when" title={formatWhen(m.createdAt, now, tz)}>
          {relativeTime(m.createdAt, now, tz)}
        </span>
      </div>
      {m.text && <p className="msg-text">{m.text}</p>}
      {m.hasAudio && (
        <div className="msg-audio">
          <audio controls preload="none" src={`/api/household/${code}/messages/${m.id}/audio`} aria-label={`Voice message, ${clock(m.durationSec)}`} />
          {m.durationSec > 0 && <span className="muted">{clock(m.durationSec)}</span>}
        </div>
      )}
      <p className={`msg-state ${m.playedAt ? "msg-played" : "msg-waiting"}`}>
        {m.playedAt ? (
          <>
            <svg className="ico" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 12.5l4 4L18 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Played {formatWhen(m.playedAt, now, tz)}
          </>
        ) : (
          <>
            <span className="led" aria-hidden="true" />
            Not played yet
          </>
        )}
      </p>
    </li>
  );
}
