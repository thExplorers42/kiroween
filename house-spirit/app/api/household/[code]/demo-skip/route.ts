import { bad, int, json, loadFamilyHouse } from "@/lib/http";
import { baseUrlFrom, houseNow, houseState } from "@/lib/house";
import { localParts } from "@/lib/time";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string }> };

/** Demo households only: run the household clock ahead, as if hours passed in silence. */
export async function POST(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!house.isDemo) return bad("Only demo households can skip time", 403);
  const body = await req.json().catch(() => ({}));
  const minutes = int(body?.minutes, 10, 300, 150);
  // Stay inside the same evening so the demo day does not roll over to tomorrow.
  const lp = localParts(houseNow(house), house.tz);
  const room = Math.max(0, 22 * 60 + 30 - (lp.hh * 60 + lp.mm));
  if (room < 10) return bad("The demo day is nearly over. Start a new demo from the home page.", 409);
  const offset = house.clockOffsetMin + Math.min(minutes, room);
  // Was the machine checking in just before the skip? Then it is still on the counter afterwards.
  const before = houseNow(house);
  const recent = await store().listEvents(house.id, new Date(before.getTime() - 15 * 60_000));
  const machineWasOn = recent.some((e) => e.kind === "heartbeat" || e.kind === "wake" || e.kind === "voice");
  await store().updateHousehold(house.id, { clockOffsetMin: offset });
  const fresh = (await store().getHousehold(house.id))!;
  // keepOnline: the machine "checked in" at the new time, so a long skip does not make it look unplugged.
  // A skip is "the kitchen stayed silent", not "the machine was unplugged", so a long skip must not raise a false
  // "machine is not answering" watch when the machine tab is open.
  if (body?.keepOnline === true || (body?.keepOnline !== false && machineWasOn)) {
    await store().addEvent(house.id, "heartbeat", { simulated: true }, houseNow(fresh));
  }
  return json(await houseState(fresh, { evaluate: true, baseUrl: baseUrlFrom(req) }));
}
