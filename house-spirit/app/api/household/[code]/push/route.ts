import { bad, json, loadFamilyHouse } from "@/lib/http";
import { pushConfigured, sendPush } from "@/lib/push";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string }> };

export async function POST(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!pushConfigured()) return bad("Push is not configured on this server", 503);
  if (!rateLimit(`push:${clientIp(req)}`, 20, 600_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  const sub = body?.subscription;
  if (!sub || typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    return bad("Invalid push subscription");
  }
  await store().savePushSub(house.id, { endpoint: sub.endpoint, sub });
  const sent = body.test
    ? await sendPush(house, {
        title: `${house.spiritName} is watching over ${house.elderName}`,
        body: "Notifications are on. You will hear from the spirit if a dose is missed or the house goes quiet.",
        tag: "test",
        url: `${new URL(req.url).origin}/family/${house.id}`,
      })
    : 0;
  return json({ ok: true, sent });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  const body = await req.json().catch(() => null);
  if (typeof body?.endpoint === "string") await store().deletePushSub(body.endpoint);
  return json({ ok: true });
}
