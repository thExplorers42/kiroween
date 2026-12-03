import { bad, json, loadFamilyHouse, str } from "@/lib/http";
import { baseUrlFrom, houseNow, houseState } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string }> };

/**
 * A family request that runs on her phone: "remind" opens the medicine card and says it aloud, "call_me" shows a big
 * Call button with the family member's number. Family code only. Her phone answers with a `task_done` event.
 */
export async function POST(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`task:${clientIp(req)}`, 10, 60_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  const type = body?.type === "call_me" ? "call_me" : body?.type === "remind" ? "remind" : null;
  if (!type) return bad("Unknown request");
  const fromName = str(body?.fromName, 40) || house.familyName;
  const baseUrl = baseUrlFrom(req);
  const before = await houseState(house, { evaluate: false, baseUrl });
  // One request at a time: a second tap while the first waits changes nothing.
  if (!before.status.task || before.status.task.type !== type) {
    await store().addEvent(house.id, "task", { type, fromName }, houseNow(house));
  }
  return json(await houseState(house, { evaluate: true, baseUrl }));
}
