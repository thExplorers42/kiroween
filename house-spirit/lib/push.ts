import webpush from "web-push";
import { store } from "./store";
import type { HouseAlert, HouseEvent, HouseStatus, Household, KnockStatus } from "./types";
import { t } from "./i18n";
import { snoozed } from "./status";
import { localParts } from "./time";

let configured: boolean | null = null;
function ready(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails("mailto:spirit@house-spirit.example", pub, priv);
  return (configured = true);
}

export function pushConfigured(): boolean {
  return ready();
}

export async function sendPush(
  house: Household,
  payload: { title: string; body: string; tag: string; url: string },
  role: "family" | "elder" = "family",
) {
  if (!ready()) return 0;
  const subs = await store().listPushSubs(house.id, role);
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(s.sub as webpush.PushSubscription, JSON.stringify(payload), { TTL: 3600 });
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await store().deletePushSub(s.endpoint);
      }
    }),
  );
  return sent;
}

/** Sends each push-worthy alert once per household (deduplicated by alert key). */
export async function dispatchAlerts(house: Household, alerts: HouseAlert[], baseUrl: string) {
  const pushable = alerts.filter((a) => a.push);
  if (!pushable.length || !ready()) return 0;
  // Nobody has turned notifications on yet: leave the alerts unclaimed, so the first phone that subscribes still
  // hears about something that is still wrong. The dashboard shows them either way.
  if ((await store().listPushSubs(house.id)).length === 0) return 0;
  let sent = 0;
  for (const a of pushable) {
    if (!(await store().claimAlert(house.id, a.key))) continue;
    const n = await sendPush(house, {
      title: a.title,
      body: a.detail,
      tag: a.key,
      url: `${baseUrl}/family/${house.id}`,
    });
    if (n === 0) {
      // Every send failed (a push service hiccup): give the key back so the next check tries again.
      await store().releaseAlert(house.id, a.key);
      continue;
    }
    await store().addEvent(house.id, "alert", { key: a.key, reason: a.reason, title: a.title });
    sent += n;
  }
  return sent;
}

/**
 * Her phone's own notifications, in her language: a dose that is due (once per slot, again after a "Later"), a family
 * request and a knock. Each is sent once per key, so polling never repeats them.
 */
export async function dispatchElder(house: Household, status: HouseStatus, events: HouseEvent[], baseUrl: string) {
  if (!ready()) return 0;
  if ((await store().listPushSubs(house.id, "elder")).length === 0) return 0;
  const d = t(house.lang);
  const url = `${baseUrl}/home/${house.deviceCode}`;
  const jobs: { key: string; title: string; body: string }[] = [];
  for (const sl of status.slots) {
    if (sl.state !== "due" && sl.state !== "missed") continue;
    if (snoozed(events, sl, new Date(status.now))) continue;
    const later = events.filter((e) => e.kind === "snooze" && e.data.medId === sl.medId && e.data.slot === sl.slot && e.data.date === sl.date).length;
    jobs.push({ key: `remind:${sl.medId}:${sl.slot}:${sl.date}:${later}`, title: d.medTime, body: `${sl.medName}${sl.doseLabel ? `, ${sl.doseLabel}` : ""}. ${d.didYouTake}` });
  }
  if (status.task) {
    const n = status.task.fromName || house.familyName;
    const title = status.task.type === "call_me" ? d.callMeAsk(n) : status.task.type === "ride" ? d.rideAsk(n, status.task.place || d.sayNoPlace) : d.remindFrom(n);
    jobs.push({ key: `task:${status.task.id}`, title, body: d.spirit });
  }
  if (status.knock && (status.knock.state === "waiting" || status.knock.state === "unanswered")) {
    jobs.push({ key: `knock:${status.knock.id}`, title: d.knockAsk(status.knock.fromName || house.familyName), body: d.iAmFine });
  }
  let sent = 0;
  for (const j of jobs) {
    if (!(await store().claimAlert(house.id, `elder:${j.key}`))) continue;
    const n = await sendPush(house, { title: j.title, body: j.body, tag: j.key.split(":").slice(0, 2).join(":"), url }, "elder");
    if (n === 0) await store().releaseAlert(house.id, `elder:${j.key}`);
    sent += n;
  }
  return sent;
}

/** One push when the elder answers a knock. Deduplicated per knock, so racing answers send one. */
export async function notifyKnockAnswered(house: Household, k: KnockStatus, now: Date, baseUrl: string) {
  if (!(await store().claimAlert(house.id, `knock_answered:${k.id}`))) return 0;
  const lp = localParts(now, house.tz);
  const hhmm = `${String(lp.hh).padStart(2, "0")}:${String(lp.mm).padStart(2, "0")}`;
  return sendPush(house, {
    title: `${house.elderName} says they are fine`,
    body: `Answered your knock at ${hhmm}.`,
    tag: `knock_answered:${k.id}`,
    url: `${baseUrl}/family/${house.id}`,
  });
}
