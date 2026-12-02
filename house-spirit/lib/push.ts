import webpush from "web-push";
import { store } from "./store";
import type { HouseAlert, Household } from "./types";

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
  let sent = 0;
  for (const a of alerts) {
    if (!a.push) continue;
    if (!(await store().claimAlert(house.id, a.key))) continue;
    await store().addEvent(house.id, "alert", { key: a.key, reason: a.reason, title: a.title });
    sent += await sendPush(house, {
      title: a.title,
      body: a.detail,
      tag: a.key,
      url: `${baseUrl}/family/${house.id}`,
    });
  }
  return sent;
}
