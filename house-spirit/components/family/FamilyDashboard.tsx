"use client";

import { useEffect, useState } from "react";
import type { HouseState } from "@/lib/house";
import { forgetLastCode, prettyCode, relativeTime, rememberLastCode, slotLabel } from "@/lib/client/format";
import { useHouse } from "./useHouse";
import { KnockCard } from "./KnockCard";
import { LeaveMessage } from "./LeaveMessage";
import { AlertRules } from "./AlertRules";
import { Notifications } from "./Notifications";
import { MedsEditor } from "./MedsEditor";
import { HouseDetails } from "./HouseDetails";
import { DeviceLink } from "./DeviceLink";
import { PrivacyCard } from "./PrivacyCard";
import { Disclosure } from "./Disclosure";
import { AlertList, HousePlate, MedsCard, Timeline, WholeDay, headline } from "./DayView";
import { Icon } from "@/components/paper/Icons";

export function FamilyDashboard({ code }: { code: string }) {
  const { load, refresh, replace } = useHouse(code);
  const [debug, setDebug] = useState(false);

  useEffect(() => {
    // Demo houses are deleted after a day, so remembering one would send "Open my house" to a missing house.
    if (load.kind === "ready" && !load.data.house.isDemo) rememberLastCode(load.data.house.id);
    if (load.kind === "missing") forgetLastCode(code);
  }, [load, code]);
  useEffect(() => {
    setDebug(new URLSearchParams(window.location.search).get("debug") === "1");
  }, []);

  if (load.kind === "loading") return <DashboardSkeleton />;
  if (load.kind === "missing") return <NotFound code={code} />;
  if (load.kind === "error") return <LoadError message={load.message} onRetry={refresh} />;

  const { data, offline } = load;
  const { house, status } = data;
  const h = headline(data);
  const dusk = h.tone === "alert" || h.tone === "night";
  const next = status.slots.find((s) => s.state === "upcoming" || s.state === "due");
  return (
    <div className={`fam pd tone-${h.tone}`}>
      <Header data={data} />
      {debug && house.isDemo && <DemoBanner data={data} onState={replace} />}
      {offline && (
        <p className="banner banner-warn" role="status">
          Can&rsquo;t reach the server. Showing the last update; trying again.
        </p>
      )}
      <main className="pd-page" id="main">
        <section className="ticket strip" aria-labelledby="day-title">
          <div className="strip-head">
            <HousePlate dusk={dusk} />
            <div className="strip-words">
              <p className="label">{weekday(status.now, house.tz)}</p>
              <h1 id="day-title">{h.title}</h1>
              <p className="strip-sub">{h.sub}</p>
              <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                {h.title}. {h.sub}
              </p>
            </div>
          </div>
          {h.tone === "new" && (
            <div className="pair-first">
              <DeviceLink code={house.deviceCode} />
            </div>
          )}
          <AlertList data={data} onState={replace} />
          <Timeline data={data} />
        </section>

        <aside className="side">
          <WholeDay data={data} />
          <MedsCard data={data} />
          <KnockCard data={data} onState={replace} />
          <LeaveMessage data={data} onSent={refresh} />
        </aside>

        <section className="settings" id="settings" aria-labelledby="settings-title">
          <h2 id="settings-title" className="settings-title">
            Settings
          </h2>
          <div className="settings-list">
            <Notifications data={data} />
            <MedsEditor data={data} onSaved={replace} />
            <AlertRules data={data} onSaved={replace} />
            <HouseDetails data={data} onSaved={replace} />
            <Disclosure id="device" title="Kitchen tablet">
              <DeviceLink code={house.deviceCode} />
            </Disclosure>
            <PrivacyCard />
          </div>
        </section>

        <div className="bar" role="region" aria-label="Quick actions">
          <div className="ticket ticket-white bar-info">
            <span className="label">{next?.state === "due" ? "Due now" : "Next"}</span>
            <strong>{next ? (next.state === "due" ? next.medName : `${next.medName} ${slotLabel(next.slot)}`) : status.slots.length ? "All done today" : "No medicines"}</strong>
          </div>
          <div className="ticket ticket-white bar-info">
            <span className="label">Last active</span>
            <strong>{status.lastVoiceAt ? relativeTime(status.lastVoiceAt, status.now, house.tz) : "Not yet today"}</strong>
          </div>
          <a className="btn btn-primary bar-knock" href="#knock">
            <Icon name="knock" size={24} /> Knock
          </a>
          <a className="btn bar-note" href="#note">
            <Icon name="pen" size={22} /> Leave a note
          </a>
        </div>
      </main>
    </div>
  );
}

function weekday(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: tz }).format(new Date(iso));
  } catch {
    return "";
  }
}

function Header({ data }: { data: HouseState }) {
  const { house, status } = data;
  const seen = status.lastSeenAt;
  return (
    <header className="pd-top">
      <a className="ticket ticket-white brand" href="/">
        <Icon name="home" size={28} /> House Spirit
      </a>
      <div className="pd-top-right">
        <span className={`ticket ticket-white tablet-pill ${status.deviceOnline ? "is-on" : "is-off"}`}>
          <span className="dot" aria-hidden="true" />
          {status.deviceOnline
            ? "Tablet on"
            : seen
              ? `Tablet off, seen ${relativeTime(seen, status.now, house.tz)}`
              : "Tablet not set up"}
        </span>
        <a className="ticket ticket-white settings-link" href="#settings">
          Settings
        </a>
      </div>
    </header>
  );
}

function DemoBanner({ data, onState }: { data: HouseState; onState: (s: HouseState) => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const knockOpen = data.status.knock?.state === "waiting" || data.status.knock?.state === "unanswered";

  const skip = async (minutes = 150, keepOnline = false) => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/household/${data.house.id}/demo-skip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(keepOnline ? { minutes, keepOnline: true } : { minutes }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body) throw new Error(body?.error || "Could not skip ahead. Try again.");
      onState(body as HouseState);
      setMsg(keepOnline ? "Skipped ahead 20 minutes. The tablet stays online." : "Skipped ahead 2½ hours. The house clock has moved on.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not skip ahead.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="demo" role="region" aria-label="Demo controls">
      <div className="demo-words">
        <p className="demo-title">Test controls</p>
        <p className="demo-line" role="status" aria-live="polite">
          {msg ?? ""}
        </p>
      </div>
      <div className="btnrow">
        <button type="button" className="btn btn-ochre" onClick={() => skip()} disabled={busy}>
          {busy ? "Skipping" : "Skip ahead 2½ quiet hours"}
        </button>
        {knockOpen && (
          <button type="button" className="btn btn-ochre" onClick={() => skip(20, true)} disabled={busy}>
            Skip 20 minutes, tablet stays online
          </button>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="fam pd" aria-busy="true">
      <p className="sr-only" role="status">
        Loading the house
      </p>
      <header className="fam-head">
        <div className="fam-head-main">
          <div className="skeleton skeleton-line" style={{ width: 120 }} />
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" style={{ width: "60%" }} />
        </div>
      </header>
      <div className="fam-main">
        <div className="card skeleton-card" style={{ height: 200 }} />
        <div className="fam-grid">
          <div className="fam-col">
            <div className="card skeleton-card" style={{ height: 220 }} />
            <div className="card skeleton-card" style={{ height: 160 }} />
          </div>
          <div className="fam-col">
            <div className="card skeleton-card" style={{ height: 180 }} />
            <div className="card skeleton-card" style={{ height: 200 }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function NotFound({ code }: { code: string }) {
  return (
    <main className="fam pd fam-narrow">
      <div className="card section notfound">
        <p className="eyebrow">House Spirit</p>
        <h1>No house with that code</h1>
        <p>
          We could not find a house for <span className="mono">{code.length === 8 ? prettyCode(code) : code}</span>.
          Check the code in the link, or start again.
        </p>
        <div className="btnrow">
          <a className="btn btn-primary" href="/setup">
            Set up a new house
          </a>
          <a className="btn" href="/pair">
            Enter a code
          </a>
        </div>
      </div>
    </main>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main className="fam pd fam-narrow">
      <div className="card section notfound" role="alert">
        <p className="eyebrow">House Spirit</p>
        <h1>We could not load the house</h1>
        <p>{message} Check your connection and try again.</p>
        <div className="btnrow">
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            Try again
          </button>
        </div>
      </div>
    </main>
  );
}
