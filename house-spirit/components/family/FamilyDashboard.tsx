"use client";

import { useEffect, useState } from "react";
import type { HouseState } from "@/lib/house";
import { spiritFor } from "@/lib/spirits";
import { possessive, prettyCode, relativeTime, rememberLastCode } from "@/lib/client/format";
import { useHouse } from "./useHouse";
import { StatusHero } from "./StatusHero";
import { TodayMeds } from "./TodayMeds";
import { KnockCard } from "./KnockCard";
import { SignsOfLife } from "./SignsOfLife";
import { LeaveMessage } from "./LeaveMessage";
import { AlertRules } from "./AlertRules";
import { Notifications } from "./Notifications";
import { MedsEditor } from "./MedsEditor";
import { HouseDetails } from "./HouseDetails";
import { DeviceLink } from "./DeviceLink";
import { PrivacyCard } from "./PrivacyCard";
import { Disclosure } from "./Disclosure";
import { HauntToggle } from "@/components/HauntToggle";

export function FamilyDashboard({ code }: { code: string }) {
  const { load, refresh, replace } = useHouse(code);

  useEffect(() => {
    if (load.kind === "ready") rememberLastCode(load.data.house.id);
  }, [load]);

  if (load.kind === "loading") return <DashboardSkeleton />;
  if (load.kind === "missing") return <NotFound code={code} />;
  if (load.kind === "error") return <LoadError message={load.message} onRetry={refresh} />;

  const { data, offline } = load;
  return (
    <div className="fam">
      <Header data={data} />
      {data.house.isDemo && <DemoBanner data={data} onState={replace} />}
      {offline && (
        <p className="banner banner-warn" role="status">
          Cannot reach the server right now. Showing what we knew at the last check. Trying again every 15 seconds.
        </p>
      )}
      <main className="fam-main" id="main">
        <StatusHero data={data} onState={replace} />
        <div className="fam-grid">
          <div className="fam-col">
            <TodayMeds data={data} />
            <KnockCard data={data} onState={replace} />
          </div>
          <div className="fam-col">
            <SignsOfLife data={data} />
            <LeaveMessage data={data} onSent={refresh} />
          </div>
        </div>
        <section className="settings" aria-labelledby="settings-title">
          <h2 id="settings-title" className="settings-title">
            House settings
          </h2>
          <div className="settings-list">
            <AlertRules data={data} onSaved={replace} />
            <Notifications data={data} />
            <MedsEditor data={data} onSaved={replace} />
            <HouseDetails data={data} onSaved={replace} />
            <Disclosure id="device" title="Set up the kitchen device">
              <DeviceLink code={data.house.deviceCode} />
            </Disclosure>
            <PrivacyCard />
          </div>
        </section>
      </main>
    </div>
  );
}

function Header({ data }: { data: HouseState }) {
  const { house, status } = data;
  const spirit = spiritFor(house.lang);
  const seen = status.lastSeenAt;
  return (
    <header className="fam-head">
      <div className="fam-head-main">
        <a className="eyebrow fam-brand" href="/">
          The House Spirit
        </a>
        <h1 className="fam-title">{possessive(house.elderName)} house</h1>
        <p className="fam-spirit">
          <span lang={house.lang}>{spirit.name}</span> keeps watch on the{" "}
          <span lang={house.lang}>{spirit.station}</span> station, {spirit.frequency}
        </p>
      </div>
      <div className="fam-head-meta">
        <span className="sr-only" role="status" aria-live="polite">
          {status.deviceOnline ? "Machine online" : "Machine offline"}
        </span>
        <span className={`pill ${status.deviceOnline ? "pill-on" : "pill-off"}`}>
          <span className="dot" aria-hidden="true" />
          {status.deviceOnline
            ? "Machine online"
            : seen
              ? `Machine offline, last seen ${relativeTime(seen, status.now, house.tz)}`
              : "Machine not set up yet"}
        </span>
        <span className="pill">
          Machine code <span className="mono">{prettyCode(house.deviceCode)}</span>
        </span>
        <HauntToggle variant="family" />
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
      setMsg(keepOnline ? "Skipped ahead 20 minutes. The machine is still online." : "Skipped ahead 2½ hours. The house clock has moved on.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not skip ahead.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="demo" role="region" aria-label="Demo controls">
      <div className="demo-words">
        <p className="demo-title">This is a demo house.</p>
        <p className="demo-line">
          Skipping runs the house clock forward as if the kitchen stayed silent, so a dose is missed and the quiet-house
          alert fires.
        </p>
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
            Skip 20 minutes, machine stays online
          </button>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="fam" aria-busy="true">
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
    <main className="fam fam-narrow">
      <div className="card section notfound">
        <p className="eyebrow">The House Spirit</p>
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
    <main className="fam fam-narrow">
      <div className="card section notfound" role="alert">
        <p className="eyebrow">The House Spirit</p>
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
