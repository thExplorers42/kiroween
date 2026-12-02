import { tts } from "@/lib/ai";
import { bad, str } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { LANGS, type Lang } from "@/lib/types";

/** Spirit's voice. 204 means "use the browser voice instead". */
export async function POST(req: Request) {
  if (!rateLimit(`tts:${clientIp(req)}`, 30, 60_000)) return new Response(null, { status: 204 });
  const body = await req.json().catch(() => null);
  const text = str(body?.text, 600);
  if (!text) return bad("Nothing to say");
  const lang: Lang = LANGS.includes(body?.lang) ? body.lang : "en";
  const audio = await tts(lang, text);
  if (!audio) return new Response(null, { status: 204 });
  return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
}
