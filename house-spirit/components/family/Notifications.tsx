"use client";

import { useEffect, useState } from "react";
import type { HouseState } from "@/lib/house";
import { disablePush, enablePush, getPushState, sendTestPush, type PushState } from "@/lib/client/push";

type Busy = null | "on" | "test" | "off";

export function Notifications({ data }: { data: HouseState }) {
  const { house, features } = data;
  const code = house.id;
  const [state, setState] = useState<PushState | "checking">("checking");
  const [busy, setBusy] = useState<Busy>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let alive = true;
    getPushState(code)
      .then((s) => alive && setState(s))
      .catch(() => alive && setState("unsupported"));
    return () => {
      alive = false;
    };
  }, [code]);

  const run = async (kind: Exclude<Busy, null>, fn: () => Promise<void>) => {
    setBusy(kind);
    setNote(null);
    try {
      await fn();
    } catch (err) {
      setNote({ ok: false, text: err instanceof Error ? err.message : "Something went wrong. Try again." });
    } finally {
      setBusy(null);
    }
  };

  const turnOn = () =>
    run("on", async () => {
      if (!features.vapidPublicKey) throw new Error("Notifications are not configured on this server.");
      const s = await enablePush(code, features.vapidPublicKey);
      setState(s);
      if (s === "on") setNote({ ok: true, text: "Notifications are on. A test notification is on its way." });
    });

  const test = () =>
    run("test", async () => {
      const sent = await sendTestPush(code);
      setNote(
        sent > 0
          ? { ok: true, text: "Test sent. It should arrive in a few seconds." }
          : { ok: false, text: "The server could not reach this phone. Turn notifications off and on again." },
      );
    });

  const turnOff = () =>
    run("off", async () => {
      setState(await disablePush(code));
      setNote({ ok: true, text: "Notifications are off on this phone. Alerts still show on this page." });
    });

  let body: React.ReactNode;
  if (!features.push) {
    body = (
      <p>
        Notifications are not configured on this server. This page still shows every alert while it is open.
      </p>
    );
  } else if (state === "checking") {
    body = <div className="skeleton skeleton-line" aria-hidden="true" />;
  } else if (state === "ios-install") {
    body = (
      <p>
        On iPhone and iPad, notifications work once this page is on your Home Screen. Tap the Share button, choose
        &ldquo;Add to Home Screen&rdquo;, open it from there and come back to this card.
      </p>
    );
  } else if (state === "unsupported") {
    body = <p>This browser cannot receive notifications. Try Chrome, Edge, Firefox or Safari on a recent phone.</p>;
  } else if (state === "denied") {
    body = (
      <p>
        Notifications are blocked for this site. Allow them in your browser or phone settings, then reload this page.
      </p>
    );
  } else if (state === "on") {
    body = (
      <>
        <p className="pushon">
          <span className="dot" aria-hidden="true" /> On for this phone. You will hear from {house.spiritName} if a dose is
          missed or the house goes quiet.
        </p>
        <div className="btnrow">
          <button type="button" className="btn" onClick={test} disabled={busy !== null}>
            {busy === "test" ? "Sending" : "Send a test"}
          </button>
          <button type="button" className="btn" onClick={turnOff} disabled={busy !== null}>
            {busy === "off" ? "Turning off" : "Turn off"}
          </button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <p>Get a notification on this phone when a dose is missed or the house goes quiet.</p>
        <div className="btnrow">
          <button type="button" className="btn btn-primary" onClick={turnOn} disabled={busy !== null}>
            {busy === "on" ? "Turning on" : "Turn on notifications"}
          </button>
        </div>
      </>
    );
  }

  return (
    <section className="card section" aria-labelledby="push-title">
      <div className="section-head">
        <h2 id="push-title">Notifications on this phone</h2>
      </div>
      {body}
      <p className={note && !note.ok ? "form-error" : "form-ok"} role="status" aria-live="polite">
        {note?.text ?? ""}
      </p>
    </section>
  );
}
