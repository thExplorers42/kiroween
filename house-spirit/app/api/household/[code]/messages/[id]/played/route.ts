import { bad, json, loadHouse } from "@/lib/http";
import { houseNow } from "@/lib/house";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string; id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  const p = await params;
  const house = await loadHouse(p.code);
  if (!house) return bad("No household with that code", 404);
  const now = houseNow(house);
  const changed = await store().markMessagePlayed(house.id, Number(p.id), now);
  if (changed) await store().addEvent(house.id, "message_played", { messageId: Number(p.id) }, now);
  return json({ ok: true, changed });
}
