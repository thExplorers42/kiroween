import webpush from "web-push";
import { store } from "./store";
import type { HouseAlert, Household, KnockStatus } from "./types";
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

export async function sendPush(house: Household, payload: { title: string; body: string; tag: string; url: string }) {
  if (!ready()) return 0;
  const subs = await store().listPushSubs(house.id);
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
