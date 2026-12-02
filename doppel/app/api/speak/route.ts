import { STOCK_VOICES, type StockVoice } from "@/lib/types";
import { modelConfigured, speak } from "@/lib/server/ai";
import { bad, error, handle, readJson, errKind } from "@/lib/server/http";
import { limitModel } from "@/lib/server/limit";
import { isObj, str } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const body = await readJson(req, 8_000);
  if (!isObj(body)) bad("body_invalid");
  // Exactly { text, voice }: anything else (reference audio, voice ids) is refused.
  if (Object.keys(body).some((k) => k !== "text" && k !== "voice")) bad("field_unexpected");
  const text = str(body.text, "text", 600, { required: true });
  // Stock voices only: never arbitrary voice ids or reference audio.
  if (typeof body.voice !== "string" || !(STOCK_VOICES as readonly string[]).includes(body.voice)) bad("voice_invalid");
  const voice = body.voice as StockVoice;
  if (!modelConfigured()) return error(503, "offline");
  if (!(await limitModel(req, 3)).ok) return error(429, "rate_limited");
  try {
    const audio = await speak(text, voice);
    return new Response(audio, {
      status: 200,
      headers: {
        "content-type": "audio/mpeg",
        "cache-control": "no-store",
        "x-doppel-label": "synthetic stock voice",
      },
    });
  } catch (e) {
    console.warn("[doppel] tts failed:", errKind(e));
    return error(503, "offline");
  }
});
