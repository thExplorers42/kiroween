"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const KEY = "hs:demoCodes";

/**
 * Creates (or reuses) this visitor's own demo household and shows both sides side by side:
 * the kitchen machine on the left, the family dashboard on the right. On a phone, a switch.
 */
export function DemoSplit() {
  const [code, setCode] = useState<string | null>(null);
  const [deviceCode, setDeviceCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"home" | "family">("home");
  const [debug, setDebug] = useState(false);
  useEffect(() => setDebug(new URLSearchParams(window.location.search).get("debug") === "1"), []);

  const create = useCallback(async () => {
    setError(null);
    setCode(null);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not open the house");
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ code: data.code, deviceCode: data.deviceCode }));
      } catch {}
      setDeviceCode(data.deviceCode);
      setCode(data.code);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open the house");
    }
  }, []);

  useEffect(() => {
    let saved: { code: string; deviceCode: string } | null = null;
    try {
      const raw = sessionStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed.code === "string" && typeof parsed.deviceCode === "string") saved = parsed;
    } catch {}
    if (saved) {
      const s = saved;
      fetch(`/api/household/${s.code}`)
        .then((r) => {
          if (!r.ok) return create();
          setDeviceCode(s.deviceCode);
          setCode(s.code);
        })
        .catch(() => create());
    } else void create();
  }, [create]);

  return (
    <main className="demo">
      <header className="demo-bar">
        <div className="demo-intro">
          <Link href="/" className="demo-home">
            House Spirit
          </Link>
          <p>
            <span className="only-wide">Left: the tablet in Mum&rsquo;s kitchen. Right: your phone. Tap &ldquo;I took it&rdquo; and watch the right side.</span>
            <span className="only-narrow">Mum&rsquo;s kitchen tablet and your phone. Switch below.</span>
          </p>
        </div>
        <div className="demo-actions">
          <button onClick={() => void create()} className="demo-btn">
            Start over
          </button>
          {code && (
            <>
              <a className="demo-btn" href={`/home/${deviceCode}`} target="_blank" rel="noreferrer">
                Tablet in a new tab
              </a>
              <a className="demo-btn" href={`/family/${code}`} target="_blank" rel="noreferrer">
                Phone view in a new tab
              </a>
            </>
          )}
        </div>
        <div className="demo-switch" role="tablist" aria-label="Which side">
          <button role="tab" aria-selected={view === "home"} onClick={() => setView("home")}>
            Kitchen tablet
          </button>
          <button role="tab" aria-selected={view === "family"} onClick={() => setView("family")}>
            Your phone
          </button>
        </div>
      </header>

      {error ? (
        <div className="demo-state">
          <p>{error}</p>
          <button className="demo-btn" onClick={() => void create()}>
            Try again
          </button>
        </div>
      ) : !code ? (
        <div className="demo-state" aria-busy="true">
          <p className="demo-loading">Opening Mum&rsquo;s house…</p>
        </div>
      ) : (
        <div className={`demo-panes show-${view}`}>
          <section className="pane pane-home" aria-label="Kitchen tablet">
            <iframe title="Kitchen tablet" src={`/home/${deviceCode}?embed=1`} allow="microphone; autoplay" />
          </section>
          <section className="pane pane-family" aria-label="Your phone">
            <div className="phone">
              <iframe title="Your phone" src={`/family/${code}?embed=1${debug ? "&debug=1" : ""}`} />
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
