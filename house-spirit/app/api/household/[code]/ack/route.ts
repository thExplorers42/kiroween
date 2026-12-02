import { bad, json, loadFamilyHouse } from "@/lib/http";
import { baseUrlFrom, houseNow, houseState } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string }> };

// Alert keys look like `help:12`, `missed:3:08:00:2026-12-02`, `quiet:2026-12-02T02:30:00.000Z`.
const KEY = /^[a-z_]{3,24}:[A-Za-z0-9:.\-]{1,70}$/;

/**
 * A family member marks an alert as dealt with. Stores one `ack` event ({ key, by }) and nothing else.
 * Family code only: the device code gets 404. A key that is not a current alert writes nothing, so a double
 * tap or a stale page is harmless. Nothing from the body is logged.
 */
export async function POST(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`ack:${clientIp(req)}`, 30, 60_000)) return bad("Slow down", 429);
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
  const key = typeof body.key === "string" ? body.key : "";
  if (!KEY.test(key)) return bad("Unknown alert");
  const by = typeof body.fromName === "string" ? body.fromName.trim() : "";
  if (by.length < 1 || by.length > 40) return bad("Name must be 1 to 40 characters");

  const baseUrl = baseUrlFrom(req);
  const current = await houseState(house, { evaluate: false, baseUrl });
  if (!current.status.alerts.some((a) => a.key === key)) return json(current);
  await store().addEvent(house.id, "ack", { key, by }, houseNow(house));
  return json(await houseState(house, { evaluate: false, baseUrl }));
}
