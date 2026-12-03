"use client";

import { useEffect, useState } from "react";
import type { HouseState } from "@/lib/house";
import type { HouseAlert } from "@/lib/types";
import { forgetLastCode, possessive, relativeTime, rememberLastCode } from "@/lib/client/format";
import { Lantern, type LanternMood } from "@/components/spirit/Lantern";
import { houseChannel, useHouse } from "./useHouse";
import { FoldedHouse } from "@/components/paper/FoldedHouse";
import { nightClose } from "@/lib/brief";
import { DayArc, DayList } from "./DayArc";
import { Knows } from "./Knows";
import { LeaveMessage } from "./LeaveMessage";
import { MedsEditor } from "./MedsEditor";
import { Notifications } from "./Notifications";
import { HouseDetails } from "./HouseDetails";
import { DeviceLink } from "./DeviceLink";
import { Disclosure } from "./Disclosure";

const SENDER_KEY = "house-spirit:sender";

/** Tells her phone, if it is open in this browser (the demo, a second tab), to look now instead of on the next poll. */
function nudge(deviceCode: string) {
  try {
    const ch = new BroadcastChannel(houseChannel(deviceCode));
    ch.postMessage("changed");
    ch.close();
  } catch {}
}

/**
 * The family's view (after Maga for Family): a one-line brief, the day on one arc, alerts you can act on, an Ask box
 * answered from the log, requests that run on her phone, and what the spirit knows.
 */
export function FamilyApp({ code }: { code: string }) {
  const { load, refresh, replace } = useHouse(code);

  useEffect(() => {
    // Demo houses are deleted after a day, so remembering one would send "Open my house" to a missing house.
    if (load.kind === "ready" && !load.data.house.isDemo) rememberLastCode(load.data.house.id);
    if (load.kind === "missing") forgetLastCode(code);
  }, [load, code]);

  if (load.kind === "loading") return <Skeleton />;
  if (load.kind === "missing") return <Gone />;
  if (load.kind === "error")
    return (
      <main className="fam fam-center">
        <div className="card fam-msg">
          <h1>Could not reach the house.</h1>
          <p>{load.message} Check your connection, then try again.</p>
          <button className="btn btn-primary" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      </main>
    );

  const { data, offline } = load;
  const { house, status } = data;
  const never = !status.lastSeenAt;

  return (
    <div className="fam">
      <a className="skip" href="#main">
        Skip to {possessive(house.elderName)} day
      </a>
      <header className="fam-top">
        <a className="fam-brand" href="/" aria-label="House Spirit home">
          <span className="fam-brand-mark" aria-hidden="true">
            <Lantern mood="idle" />
          </span>
          House Spirit
        </a>
        <nav className="fam-nav" aria-label="Sections">
          <a href="#ask">Ask</a>
          <a href="#do">Do</a>
          <a href="#knows">Knows</a>
          <a href="#phone">Phone</a>
        </nav>
      </header>
      {offline ? (
        <p className="fam-banner" role="status">
          No connection right now. Showing the last update; trying again.
        </p>
      ) : null}
      {house.isDemo ? <DemoBar data={data} onState={replace} /> : null}

      <main id="main" className="fam-grid">
        <div className="fam-col">
          <Brief data={data} />
          <NightClose data={data} />
          {never ? <PairFirst data={data} /> : null}
          <Alerts data={data} onState={replace} />
          <section className="card daycard" aria-labelledby="day-h">
            <div className="card-head">
              <h2 id="day-h">{possessive(house.elderName)} day</h2>
              <span className="hint">{weekday(status.now, house.tz)}</span>
            </div>
            <DayArc data={data} />
            <DayList data={data} />
          </section>
          <Ask data={data} />
        </div>
        <div className="fam-col">
          <Tasks data={data} onState={replace} />
          <LeaveMessage
            data={data}
            onSent={() => {
              nudge(house.deviceCode);
              void refresh();
            }}
          />
          <Knows data={data} onSaved={replace} />
          <MedsEditor data={data} onSaved={replace} />
          <Phone data={data} />
          <Notifications data={data} />
          <HouseDetails data={data} onSaved={replace} />
          <Privacy />
        </div>
      </main>
    </div>
  );
}

/* ---------------------------------------------------------------- brief */

function Brief({ data }: { data: HouseState }) {
  const { house, status, brief } = data;
  const taken = status.slots.filter((s) => s.state === "taken").length;
  const mood: LanternMood = brief.tone === "alert" ? "fierce" : brief.tone === "watch" ? "worried" : status.awake ? "happy" : "asleep";
  return (
    <section className={`card brief tone-${brief.tone}`} aria-labelledby="brief-h">
      <div className="brief-lantern" aria-hidden="true">
        <Lantern mood={mood} />
      </div>
      <div className="brief-house" aria-hidden="true">
        <FoldedHouse trickster={brief.tone !== "calm"} />
      </div>
      <div className="brief-words">
        <h1 id="brief-h">{brief.line}</h1>
        <p>{brief.detail}</p>
        <p className="sr-only" role="status" aria-live="polite">
          {brief.line}
        </p>
      </div>
      <ul className="brief-stats">
        <li>
          <b>
            {taken}/{status.slots.length}
          </b>{" "}
          doses taken
        </li>
        <li className={status.tricksToday ? "is-trick" : ""}>
          <b>{status.tricksToday}</b> {status.tricksToday === 1 ? "trick" : "tricks"} turned away
        </li>
        <li>
          <b>{status.chatsToday}</b> {status.chatsToday === 1 ? "talk" : "talks"}
        </li>
        <li>
          Last heard <b>{status.lastSeenAt ? relativeTime(status.lastSeenAt, status.now, house.tz) : "not yet"}</b>
        </li>
      </ul>
    </section>
  );
}

/* ---------------------------------------------------------------- night close */

function NightClose({ data }: { data: HouseState }) {
  const night = nightClose(data.house, data.status);
  return (
    <section className={`card night-close${night.shut ? " is-shut" : ""}`} aria-labelledby="night-h">
      <h2 id="night-h">{night.line}</h2>
      <p>{night.detail}</p>
    </section>
  );
}

/* ---------------------------------------------------------------- alerts */

function Alerts({ data, onState }: { data: HouseState; onState: (s: HouseState) => void }) {
  const { house, status } = data;
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string>("");
  const shown = status.alerts.filter((a) => a.reason !== "dose_due");
  if (!shown.length) return null;
  const me = sender(house.familyName);

  const act = async (key: string, url: string, body: object, done: string) => {
    setBusy(key);
    setNote("");
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const out = await res.json().catch(() => null);
      if (!res.ok) throw new Error(out?.error || "Could not send. Try again.");
      if (out?.house) onState(out);
      nudge(house.deviceCode);
      setNote(done);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not send.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="alerts" aria-label="Needs you">
      {shown.map((a: HouseAlert) => (
        <article key={a.key} className={`card alert is-${a.reason === "trick" ? "trick" : a.level}`}>
          <h2>{a.title}</h2>
          <p>{a.detail}</p>
          <div className="alert-actions">
            {house.phone ? (
              <a className="btn btn-primary" href={`tel:${house.phone.replace(/[^\d+]/g, "")}`}>
                Call {house.elderName}
              </a>
            ) : null}
            {a.reason === "missed_dose" || a.reason === "quiet" ? (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy !== null}
                onClick={() => act(a.key + ":r", `/api/household/${house.id}/task`, { type: "remind", fromName: me }, `${house.elderName}'s phone will show the medicine card now.`)}
              >
                Remind {house.elderName} now
              </button>
            ) : null}
            {a.reason === "quiet" || a.reason === "knock_unanswered" ? (
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy !== null}
                onClick={() => act(a.key + ":k", `/api/household/${house.id}/knock`, { fromName: me, relation: house.familyRelation }, `Asked ${house.elderName} if all is well.`)}
              >
                Ask if all is well
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-link"
              disabled={busy !== null}
              onClick={() => act(a.key, `/api/household/${house.id}/ack`, { key: a.key, fromName: me }, "Marked as checked.")}
            >
              I&rsquo;ve checked
            </button>
          </div>
        </article>
      ))}
      <p className="hint" role="status" aria-live="polite">
        {note}
      </p>
    </section>
  );
}

/* ---------------------------------------------------------------- ask */

function Ask({ data }: { data: HouseState }) {
  const { house } = data;
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState<{ q: string; answer: string; looked: string[] } | { q: string; error: string } | null>(null);
  const ideas = [`Did ${house.elderName} take the tablets today?`, "Any tricks today?", `When did we last hear from ${house.elderName}?`];
  const ask = async (question: string) => {
    const text = question.trim();
    if (!text) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/household/${house.id}/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text }) });
      const out = await res.json().catch(() => null);
      if (!res.ok || !out) throw new Error(out?.error || "Could not ask. Try again.");
      setA({ q: text, answer: out.answer, looked: out.looked });
    } catch (err) {
      setA({ q: text, error: err instanceof Error ? err.message : "Could not ask." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card ask" id="ask" aria-labelledby="ask-h">
      <h2 id="ask-h">Ask the spirit</h2>
      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(q);
        }}
      >
        <label htmlFor="ask-q" className="sr-only">
          Your question
        </label>
        <input id="ask-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={ideas[0]} maxLength={300} autoComplete="off" />
        <button type="submit" className="btn btn-primary" disabled={busy || !q.trim()}>
          {busy ? "Asking" : "Ask"}
        </button>
      </form>
      <div className="ask-ideas">
        {ideas.map((i) => (
          <button
            key={i}
            type="button"
            className="chip chip-btn"
            onClick={() => {
              setQ(i);
              void ask(i);
            }}
          >
            {i}
          </button>
        ))}
      </div>
      {a ? (
        <div className="ask-answer" role="status" aria-live="polite">
          <p className="ask-q">{a.q}</p>
          {"error" in a ? (
            <p className="form-error">{a.error}</p>
          ) : (
            <>
              <p className="ask-a">{a.answer}</p>
              <p className="ask-looked">
                <span>Looked at:</span> {a.looked.join(" · ")}
              </p>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

/* ---------------------------------------------------------------- requests that run on her phone */

function Tasks({ data, onState }: { data: HouseState; onState: (s: HouseState) => void }) {
  const { house, status } = data;
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [ridePlace, setRidePlace] = useState(house.memory.places[0]?.name ?? "the temple");
  const me = sender(house.familyName);
  const send = async (kind: "remind" | "call_me" | "knock" | "ride") => {
    setBusy(kind);
    setNote("");
    try {
      const url = kind === "knock" ? `/api/household/${house.id}/knock` : `/api/household/${house.id}/task`;
      const body =
        kind === "knock"
          ? { fromName: me, relation: house.familyRelation }
          : { type: kind, fromName: me, place: kind === "ride" ? ridePlace.trim() : "" };
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const out = await res.json().catch(() => null);
      if (!res.ok) throw new Error(out?.error || "Could not send. Try again.");
      if (out?.house) onState(out);
      nudge(house.deviceCode);
      setNote(
        kind === "remind"
          ? `Sent. ${possessive(house.elderName)} phone shows the medicine card and says it aloud.`
          : kind === "call_me"
            ? `Sent. ${house.elderName} sees a big “Call ${me}” button.`
            : kind === "ride"
              ? `Sent. ${house.elderName} is asked about a ride to ${ridePlace}, and the map stays closed until she says yes.`
              : `Sent. ${house.elderName} sees “Are you all right?” with one button: I am fine.`,
      );
    } catch (err) {
      setNote(err instanceof Error ? err.message : "Could not send.");
    } finally {
      setBusy(null);
    }
  };
  const knock = status.knock;
  return (
    <section className="card tasks" id="do" aria-labelledby="do-h">
      <h2 id="do-h">Do something on {possessive(house.elderName)} phone</h2>
      <div className="task-list">
        <button type="button" className="task" disabled={busy !== null || status.slots.length === 0} onClick={() => void send("remind")}>
          <b>Remind about medicine now</b>
          <span>Opens the medicine card with one big Yes.</span>
        </button>
        <button type="button" className="task" disabled={busy !== null} onClick={() => void send("call_me")}>
          <b>Ask {house.elderName} to call you</b>
          <span>A big Call {me} button, your number already in it.</span>
        </button>
        <div className="task task-ride">
          <label className="field">
            <span>Ask {house.elderName} about a ride</span>
            <input className="input" value={ridePlace} maxLength={80} onChange={(e) => setRidePlace(e.target.value)} />
          </label>
          <button type="button" className="btn btn-ghost" disabled={busy !== null || !ridePlace.trim()} onClick={() => void send("ride")}>
            Send the ride question
          </button>
          <span>Her phone asks yes before any map opens. Nothing is booked.</span>
        </div>
        <button type="button" className="task" disabled={busy !== null || !!status.knockNextAllowedAt} onClick={() => void send("knock")}>
          <b>Ask if all is well</b>
          <span>One button: I am fine. You hear back when it is tapped.</span>
        </button>
      </div>
      <p className="hint" role="status" aria-live="polite">
        {note ||
          (status.task
            ? `Waiting: ${status.task.type === "remind" ? "medicine reminder" : status.task.type === "ride" ? `ride to ${status.task.place || "a place"}` : "call request"} sent ${relativeTime(status.task.at, status.now, house.tz)}.`
            : "") ||
          (knock?.state === "answered" ? `${house.elderName} answered “I am fine” ${relativeTime(knock.answeredAt, status.now, house.tz)}.` : knock?.state === "waiting" ? `Waiting for ${house.elderName} to answer.` : "")}
      </p>
    </section>
  );
}

/* ---------------------------------------------------------------- her phone */

function PairFirst({ data }: { data: HouseState }) {
  return (
    <section className="card pairfirst" aria-labelledby="pf-h">
      <h2 id="pf-h">Now set up {possessive(data.house.elderName)} phone</h2>
      <p className="section-intro">Open this on {possessive(data.house.elderName)} phone. It takes a minute, and nothing to sign in to.</p>
      <DeviceLink code={data.house.deviceCode} />
    </section>
  );
}

function Phone({ data }: { data: HouseState }) {
  const { house, status } = data;
  const seen = status.lastSeenAt ? relativeTime(status.lastSeenAt, status.now, house.tz) : null;
  const rem =
    status.reminders === "on"
      ? "Reminders are on."
      : status.reminders === "denied"
        ? "Reminders were blocked on the phone, so the spirit reminds only while it is open. A call at dose time helps."
        : status.reminders === "unsupported"
          ? "This phone's browser cannot show reminders; the medicine card appears whenever the spirit is opened."
          : "Not asked about reminders yet.";
  return (
    <Disclosure id="phone" title={`${possessive(house.elderName)} phone`}>
      <p className="section-intro">
        {seen ? `Connected. Last opened ${seen}.` : "Not connected yet."} {rem}
      </p>
      <DeviceLink code={house.deviceCode} />
    </Disclosure>
  );
}

function Privacy() {
  return (
    <Disclosure id="privacy" title="What is kept">
      <ul className="privacy">
        <li>
          <b>Kept:</b> doses taken, the kind of each trick (&ldquo;fake bank warning&rdquo;), how long each talk was, what was opened (a call to
          Ravi, music), and the notes you leave.
        </li>
        <li>
          <b>Never kept:</b> the voice, the words said to the spirit, or the text of any message checked for tricks. They are used once to
          answer and then dropped.
        </li>
      </ul>
    </Disclosure>
  );
}

/* ---------------------------------------------------------------- demo controls */

function DemoBar({ data, onState }: { data: HouseState; onState: (s: HouseState) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const skip = async () => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/household/${data.house.id}/demo-skip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes: 150 }),
      });
      const out = await res.json().catch(() => null);
      if (!res.ok) throw new Error(out?.error || "Could not skip ahead.");
      onState(out);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not skip ahead.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fam-demo">
      <p>Sample house. Its clock can run ahead so you can see a missed dose.</p>
      <button type="button" className="btn btn-ghost" onClick={() => void skip()} disabled={busy}>
        {busy ? "Skipping" : "Skip ahead 2½ hours"}
      </button>
      {err ? <p className="form-error">{err}</p> : null}
    </div>
  );
}

/* ---------------------------------------------------------------- helpers and empty states */

function sender(fallback: string): string {
  try {
    return localStorage.getItem(SENDER_KEY)?.trim() || fallback;
  } catch {
    return fallback;
  }
}

function weekday(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: tz }).format(new Date(iso));
  } catch {
    return "";
  }
}

function Skeleton() {
  return (
    <div className="fam" aria-busy="true">
      <header className="fam-top">
        <span className="fam-brand">House Spirit</span>
      </header>
      <main className="fam-grid">
        <div className="fam-col">
          <div className="card skeleton" style={{ height: 180 }} />
          <div className="card skeleton" style={{ height: 320 }} />
        </div>
        <div className="fam-col">
          <div className="card skeleton" style={{ height: 220 }} />
        </div>
      </main>
    </div>
  );
}

function Gone() {
  return (
    <main className="fam fam-center">
      <div className="card fam-msg">
        <h1>This link opens onto an empty lot.</h1>
        <p>The house was never built here, or this was a sample house the wind cleared after a day. No account to recover. Start a new one, or try the sample.</p>
        <div className="alert-actions">
          <a className="btn btn-primary" href="/setup">
            Set up a house
          </a>
          <a className="btn btn-ghost" href="/demo">
            Try the sample house
          </a>
        </div>
      </div>
    </main>
  );
}
