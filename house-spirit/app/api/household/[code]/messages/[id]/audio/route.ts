import { bad, loadHouse } from "@/lib/http";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string; id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const p = await params;
  const house = await loadHouse(p.code);
  if (!house) return bad("No household with that code", 404);
  const clip = await store().getMessageAudio(house.id, Number(p.id));
  if (!clip) return bad("No voice clip", 404);
  return new Response(new Uint8Array(clip.audio), {
    headers: { "Content-Type": clip.mime, "Cache-Control": "private, max-age=3600" },
  });
}
