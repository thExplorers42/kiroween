"use client";
import { useState } from "react";
import s from "./share.module.css";

/** Send a link to the group chat: the phone's share sheet, else copy. WhatsApp as a direct option. */
export function ShareButton({ url, text, label = "Send to the group chat", className = "btn primary lg" }: { url: string; text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const short = url.replace(/^https?:\/\//, "");

  async function go() {
    const data = { title: "Doppel", text, url };
    try {
      if (typeof navigator !== "undefined" && navigator.share && (!navigator.canShare || navigator.canShare(data))) {
        await navigator.share(data);
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return; // they closed the sheet
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setState("copied");
      setTimeout(() => setState("idle"), 2200);
    } catch {
      setState("failed");
    }
  }

  return (
    <div className={s.wrap}>
      <div className={s.row}>
        <button className={className} onClick={go}>{state === "copied" ? "Link copied. Paste it in the chat" : label}</button>
        <a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      </div>
      <input className={s.link} readOnly value={short} aria-label="Link to share" onFocus={(e) => e.currentTarget.select()} />
      {state === "failed" && <p className="small muted" style={{ margin: 0 }} role="alert">Copy the link above and paste it in your chat.</p>}
    </div>
  );
}
