import { bad, json, loadFamilyHouse, str } from "@/lib/http";
import { baseUrlFrom, houseNow, houseState } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { knockCooldown } from "@/lib/status";
import { store } from "@/lib/store";
import { RELATIONS, type Relation } from "@/lib/types";

type Ctx = { params: Promise<{ code: string }> };

/**
 * A family member knocks. Stores one `knock` event ({ fromName, relation }) and nothing else.
 * The 5 minute cooldown comes from the event log so it holds across serverless instances.
 * Nothing from the body is logged.
 */
export async function POST(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`knock:${clientIp(req)}`, 12, 60_000)) return bad("Slow down", 429);
  const raw = await req.text().catch(() => "");
  if (raw.length > 16_384) return bad("Request too large", 413);
  let body: Record<string, unknown> | null = null;
  try {
    const parsed = JSON.parse(raw);
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    body = null;
  }
  if (!body) return bad("Expected JSON");
  const fromName = typeof body.fromName === "string" ? body.fromName.trim() : "";
  if (fromName.length < 1 || fromName.length > 40) return bad("Name must be 1 to 40 characters");
  if (typeof body.relation !== "string" || !RELATIONS.includes(body.relation as Relation)) return bad("Unknown relation");

  const now = houseNow(house);
  const s = store();
  const events = await s.listEvents(house.id, new Date(now.getTime() - 36 * 3600_000));
  const cd = knockCooldown(events, now);
  if (!cd.allowed) {
    return json({ error: "The spirit was knocked a moment ago. Please wait a little.", retryAfterSec: cd.retryAfterSec }, 429);
  }
  await s.addEvent(house.id, "knock", { fromName: str(fromName, 40), relation: body.relation }, now);
  return json(await houseState(house, { evaluate: false, baseUrl: baseUrlFrom(req) }));
}
