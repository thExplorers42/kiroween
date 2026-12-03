import { freshPairingCode, newCode } from "@/lib/codes";
import { bad, int, json, str } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { spiritFor } from "@/lib/spirits";
import { store } from "@/lib/store";
import { parseMeds } from "@/lib/meds";
import { parseMemory } from "@/lib/memory";
import { safeTz } from "@/lib/time";
import { DEFAULT_KNOCK_TIMEOUT_MIN } from "@/lib/status";
import { LANGS, RELATIONS, type Lang, type Relation } from "@/lib/types";

export async function POST(req: Request) {
  if (!rateLimit(`create:${clientIp(req)}`, 10, 3600_000)) return bad("Too many households from this network. Try later.", 429);
  const body = await req.json().catch(() => null);
  if (!body) return bad("Expected JSON");
  const elderName = str(body.elderName, 40);
  const familyName = str(body.familyName, 40);
  if (!elderName || !familyName) return bad("Both names are needed");
  const lang: Lang = LANGS.includes(body.lang) ? body.lang : "en";
  const meds = parseMeds(body.meds) ?? [];
  const wakeHour = int(body.wakeHour, 4, 12, 8);
  const sleepHour = int(body.sleepHour, wakeHour + 6, 24, 21);
  // Creating a house never looks up or asks for an existing code: the server makes both new codes here.
  const id = newCode();
  const deviceCode = await freshPairingCode(async (c) => (await store().getHouseholdByDeviceCode(c)) !== null);
  const phone = str(body.phone, 24).replace(/[^\d+()\s-]/g, "");
  const familyRelation: Relation = RELATIONS.includes(body.familyRelation) ? body.familyRelation : "family";
  // The person who sets the house up is the first person the spirit can call.
  const familyPhone = str(body.familyPhone, 24).replace(/[^\d+()\s-]/g, "");
  const memory = parseMemory(body.memory) ?? { people: [], places: [], notes: [] };
  if (!memory.people.some((p) => p.name.toLowerCase() === familyName.toLowerCase())) {
    memory.people.unshift({ name: familyName, relation: familyRelation, phone: familyPhone });
  }
  await store().createHousehold(
    {
      id,
      elderName,
      familyName,
      spiritName: spiritFor(lang).name,
      lang,
      tz: safeTz(str(body.tz, 64, "UTC")),
      quietHours: int(body.quietHours, 1, 12, 6),
      wakeHour,
      sleepHour,
      graceMin: int(body.graceMin, 15, 240, 60),
      isDemo: false,
      knockTimeoutMin: DEFAULT_KNOCK_TIMEOUT_MIN,
      clockOffsetMin: 0,
      phone,
      familyRelation,
      deviceCode,
      memory,
    },
    meds,
  );
  return json({ code: id, deviceCode }, 201);
}
