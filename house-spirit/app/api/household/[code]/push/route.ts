import { bad, json, loadHouse } from "@/lib/http";
import { isFamilyCode } from "@/lib/house";
import { t } from "@/lib/i18n";
import { pushConfigured, sendPush } from "@/lib/push";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string }> };

/** The family code subscribes a family phone (alerts); the pairing code subscribes her phone (reminders, requests). */
export async function POST(req: Request, { params }: Ctx) {
  const raw = (await params).code;
  const house = await loadHouse(raw);
  if (!house) return bad("No household with that code", 404);
  if (!pushConfigured()) return bad("Push is not configured on this server", 503);
  if (!rateLimit(`push:${clientIp(req)}`, 20, 600_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  const sub = body?.subscription;
  if (!sub || typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    return bad("Invalid push subscription");
  }
  const role = isFamilyCode(house, raw) ? "family" : "elder";
  await store().savePushSub(house.id, { endpoint: sub.endpoint, sub, role });
  const origin = new URL(req.url).origin;
  const sent = !body.test
    ? 0
    : role === "family"
      ? await sendPush(house, {
          title: `Notifications are on for ${house.elderName}`,
          body: "You will hear when a dose is missed, a trick is turned away, or something needs you.",
          tag: "test",
          url: `${origin}/family/${house.id}`,
        })
      : await sendPush(
          house,
          { title: t(house.lang).remindersOn, body: t(house.lang).spirit, tag: "test", url: `${origin}/home/${house.deviceCode}` },
          "elder",
        );
  return json({ ok: true, sent });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const house = await loadHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  const body = await req.json().catch(() => null);
  if (typeof body?.endpoint === "string") await store().deletePushSub(body.endpoint);
  return json({ ok: true });
}
