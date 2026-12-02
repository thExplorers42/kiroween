import { parseMeds } from "@/lib/meds";
import { bad, int, json, loadHouse, str } from "@/lib/http";
import { baseUrlFrom, houseState } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { MAX_KNOCK_TIMEOUT_MIN, MIN_KNOCK_TIMEOUT_MIN } from "@/lib/status";
import { spiritFor } from "@/lib/spirits";
import { store } from "@/lib/store";
import { LANGS, type Household } from "@/lib/types";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const house = await loadHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`get:${clientIp(req)}`, 240, 60_000)) return bad("Slow down", 429);
  return json(await houseState(house, { evaluate: true, baseUrl: baseUrlFrom(req) }));
}

export async function PATCH(req: Request, { params }: Ctx) {
  const house = await loadHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`patch:${clientIp(req)}`, 60, 60_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  if (!body) return bad("Expected JSON");
  const patch: Partial<Household> = {};
  if (body.knockTimeoutMin !== undefined) {
    const n = body.knockTimeoutMin;
    if (typeof n !== "number" || !Number.isInteger(n) || n < MIN_KNOCK_TIMEOUT_MIN || n > MAX_KNOCK_TIMEOUT_MIN) {
      return bad(`Knock timeout must be a whole number of minutes from ${MIN_KNOCK_TIMEOUT_MIN} to ${MAX_KNOCK_TIMEOUT_MIN}`);
    }
    patch.knockTimeoutMin = n;
  }
  if (body.lang !== undefined) {
    if (!LANGS.includes(body.lang)) return bad("Unknown language");
    patch.lang = body.lang;
    patch.spiritName = spiritFor(body.lang).name;
  }
  if (body.elderName !== undefined) patch.elderName = str(body.elderName, 40) || house.elderName;
  if (body.familyName !== undefined) patch.familyName = str(body.familyName, 40) || house.familyName;
  if (body.quietHours !== undefined) patch.quietHours = int(body.quietHours, 1, 12, house.quietHours);
  if (body.wakeHour !== undefined) patch.wakeHour = int(body.wakeHour, 0, 12, house.wakeHour);
  if (body.sleepHour !== undefined) patch.sleepHour = int(body.sleepHour, (patch.wakeHour ?? house.wakeHour) + 6, 24, house.sleepHour);
  if (body.graceMin !== undefined) patch.graceMin = int(body.graceMin, 15, 240, house.graceMin);
  await store().updateHousehold(house.id, patch);
  if (body.meds !== undefined) {
    const meds = parseMeds(body.meds);
    if (!meds) return bad("Medicines must be a list");
    await store().replaceMeds(house.id, meds);
  }
  const fresh = (await store().getHousehold(house.id))!;
  return json(await houseState(fresh, { evaluate: false, baseUrl: baseUrlFrom(req) }));
}
