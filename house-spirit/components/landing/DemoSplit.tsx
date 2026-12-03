"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Lang } from "@/lib/types";
import { Lantern } from "@/components/spirit/Lantern";

const KEY = "hs:demo";
const LANG_LABEL: Record<Lang, string> = { en: "English", hi: "हिन्दी", kn: "ಕನ್ನಡ", es: "Español" };

/**
 * A sample house of the visitor's own, both screens at once: her phone on the left, the family view on the right.
 * On a phone or a narrow iPad, two tabs. Everything done on one side shows on the other within a second.
 */
export function DemoSplit() {
  const [codes, setCodes] = useState<{ code: string; deviceCode: string; lang: Lang } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"her" | "you">("her");
  const [busy, setBusy] = useState(false);

  const create = useCallback(async (lang: Lang) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not open the sample house.");
      const next = { code: data.code, deviceCode: data.deviceCode, lang };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      setCodes(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the sample house.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let saved: { code: string; deviceCode: string; lang: Lang } | null = null;
    try {
      const p = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (p && typeof p.code === "string" && typeof p.deviceCode === "string") saved = { ...p, lang: p.lang ?? "en" };
    } catch {}
    const tab = new URLSearchParams(window.location.search).get("view");
    if (tab === "you") setView("you");
    if (!saved) return void create("en");
    const s = saved;
    fetch(`/api/household/${s.code}`, { cache: "no-store" })
      .then((r) => (r.ok ? setCodes(s) : create(s.lang)))
      .catch(() => create(s.lang));
  }, [create]);

  const pick = (v: "her" | "you") => {
    setView(v);
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("view", v);
      window.history.replaceState(window.history.state, "", u);
    } catch {}
  };

  return (
    <main className="demo">
      <header className="demo-bar">
        <Link href="/" className="demo-home">
          <span className="demo-mark" aria-hidden="true">
            <Lantern mood="idle" />
          </span>
          House Spirit
        </Link>
        <p className="demo-intro">
          A sample house. Ask her phone <i>&ldquo;Is this a trick?&rdquo;</i>, tap <i>Yes, I took it</i>, or leave a note, and watch the other screen.
        </p>
        <div className="demo-tools">
          <label className="demo-lang">
            <span>Her language</span>
            <select
              className="input"
              value={codes?.lang ?? "en"}
              disabled={busy}
              onChange={(e) => void create(e.target.value as Lang)}
            >
              {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
                <option key={l} value={l}>
                  {LANG_LABEL[l]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-night" onClick={() => void create(codes?.lang ?? "en")} disabled={busy}>
            {busy ? "Opening" : "Start over"}
          </button>
        </div>
        <div className="demo-switch" role="tablist" aria-label="Which screen">
          <button type="button" role="tab" id="tab-her" aria-controls="pane-her" aria-selected={view === "her"} onClick={() => pick("her")}>
            Her phone
          </button>
          <button type="button" role="tab" id="tab-you" aria-controls="pane-you" aria-selected={view === "you"} onClick={() => pick("you")}>
            Your view
          </button>
        </div>
      </header>

      {error ? (
        <div className="demo-state" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn-ember" onClick={() => void create(codes?.lang ?? "en")}>
            Try again
          </button>
        </div>
      ) : !codes ? (
        <div className="demo-state" aria-busy="true">
          <div className="demo-wait" aria-hidden="true">
            <Lantern mood="thinking" />
          </div>
          <p>Lighting the lantern…</p>
        </div>
      ) : (
        <div className={`demo-panes show-${view}`}>
          <section className="pane pane-her" id="pane-her" role="tabpanel" aria-labelledby="tab-her">
            <h2 className="pane-label">Her phone</h2>
            <div className="device device-phone">
              <iframe key={codes.deviceCode} title="Her phone" src={`/home/${codes.deviceCode}?embed=1`} allow="microphone; autoplay; clipboard-read" />
            </div>
            <a className="pane-open" href={`/home/${codes.deviceCode}`} target="_blank" rel="noreferrer">
              Open her phone full screen
            </a>
          </section>
          <section className="pane pane-you" id="pane-you" role="tabpanel" aria-labelledby="tab-you">
            <h2 className="pane-label">Your view</h2>
            <div className="device device-wide">
              <iframe key={codes.code} title="Your view" src={`/family/${codes.code}`} />
            </div>
            <a className="pane-open" href={`/family/${codes.code}`} target="_blank" rel="noreferrer">
              Open your view full screen
            </a>
          </section>
        </div>
      )}
    </main>
  );
}
