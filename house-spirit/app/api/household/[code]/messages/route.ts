import { bad, int, json, loadFamilyHouse, loadHouse, str } from "@/lib/http";
import { houseNow } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";
import { RELATIONS, type Relation } from "@/lib/types";

type Ctx = { params: Promise<{ code: string }> };

const MAX_AUDIO = 400 * 1024; // about 30 seconds of Opus

export async function GET(_req: Request, { params }: Ctx) {
  const house = await loadHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  return json({ messages: await store().listMessages(house.id, 30) });
}

/**
 * The family leaves a message on the machine: text, a short voice clip, or both.
 * This is the family's own recording; nothing from the elder's room is stored.
 */
export async function POST(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`msg:${clientIp(req)}`, 20, 3600_000)) return bad("Too many messages for now. Try again later.", 429);

  let fromName = "";
  let relation: Relation = "family";
  let text = "";
  let audio: Buffer | null = null;
  let audioMime: string | null = null;
  let durationSec = 0;

  const type = req.headers.get("content-type") || "";
  if (type.includes("multipart/form-data")) {
    const form = await req.formData();
    fromName = str(form.get("fromName"), 40);
    relation = RELATIONS.includes(form.get("relation") as Relation) ? (form.get("relation") as Relation) : "family";
    text = str(form.get("text"), 500);
    durationSec = int(form.get("durationSec"), 0, 60, 0);
    const file = form.get("audio");
    if (file && typeof file !== "string" && file.size > 0) {
      if (file.size > MAX_AUDIO) return bad("Voice message is too long. Keep it under 30 seconds.", 413);
      const mime = (file.type || "audio/webm").split(";")[0];
      if (!/^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a|wav)$/.test(mime)) return bad("Unsupported audio format", 415);
      audio = Buffer.from(await file.arrayBuffer());
      audioMime = file.type || mime;
    }
  } else {
    const body = await req.json().catch(() => null);
    if (!body) return bad("Expected a message");
    fromName = str(body.fromName, 40);
    relation = RELATIONS.includes(body.relation) ? body.relation : "family";
    text = str(body.text, 500);
  }
  if (!text && !audio) return bad("Write something or record a voice message");
  const msg = await store().addMessage(house.id, {
    fromName,
    relation,
    text,
    audio,
    audioMime,
    durationSec,
    createdAt: houseNow(house),
  });
  return json({ message: msg }, 201);
}
