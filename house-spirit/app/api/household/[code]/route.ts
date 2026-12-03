import { parseMeds } from "@/lib/meds";
import { parseMemory } from "@/lib/memory";
import { bad, int, json, loadFamilyHouse, loadHouse, str } from "@/lib/http";
import { baseUrlFrom, forDevice, houseState, isFamilyCode } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { MAX_KNOCK_TIMEOUT_MIN, MIN_KNOCK_TIMEOUT_MIN } from "@/lib/status";
import { spiritFor } from "@/lib/spirits";
import { store } from "@/lib/store";
import { LANGS, RELATIONS, type Household } from "@/lib/types";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const house = await loadHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`get:${clientIp(req)}`, 240, 60_000)) return bad("Slow down", 429);
  const state = await houseState(house, { evaluate: true, baseUrl: baseUrlFrom(req) });
  return json(isFamilyCode(house, (await params).code) ? state : forDevice(state));
}

export async function PATCH(req: Request, { params }: Ctx) {
  const house = await loadHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`patch:${clientIp(req)}`, 60, 60_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  if (!body) return bad("Expected JSON");
  // The kitchen device (device code) may only turn its own dial. Everything else needs the family code.
  const isFamily = Boolean(await loadFamilyHouse((await params).code));
  if (!isFamily && Object.keys(body).some((k) => k !== "lang")) return bad("Only the family dashboard can change this", 403);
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
  if (body.phone !== undefined) patch.phone = str(body.phone, 24).replace(/[^\d+()\s-]/g, "");
  if (body.familyRelation !== undefined && RELATIONS.includes(body.familyRelation)) patch.familyRelation = body.familyRelation;
  if (body.graceMin !== undefined) patch.graceMin = int(body.graceMin, 15, 240, house.graceMin);
  if (body.memory !== undefined) {
    const memory = parseMemory(body.memory);
    if (!memory) return bad("What the spirit knows must be people, places and notes");
    patch.memory = memory;
  }
  await store().updateHousehold(house.id, patch);
  if (body.meds !== undefined) {
    const meds = parseMeds(body.meds);
    if (!meds) return bad("Medicines must be a list");
    await store().replaceMeds(house.id, meds);
  }
  const fresh = (await store().getHousehold(house.id))!;
  const state = await houseState(fresh, { evaluate: false, baseUrl: baseUrlFrom(req) });
  return json(isFamily ? state : forDevice(state));
}
