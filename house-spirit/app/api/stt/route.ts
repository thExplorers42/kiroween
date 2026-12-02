import { stt } from "@/lib/ai";
import { bad, json } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { LANGS, type Lang } from "@/lib/types";

/**
 * Push-to-talk transcription. The clip is forwarded to the model and dropped when the request ends.
 * 503 tells the device to use the browser's own recognition or the keyboard.
 */
export async function POST(req: Request) {
  if (!rateLimit(`stt:${clientIp(req)}`, 20, 60_000)) return bad("Slow down", 429);
  const form = await req.formData().catch(() => null);
  const file = form?.get("audio");
  if (!file || typeof file === "string") return bad("No audio");
  if (file.size > 1_500_000) return bad("Clip too long", 413);
  const raw = form?.get("lang");
  const lang: Lang = LANGS.includes(raw as Lang) ? (raw as Lang) : "en";
  const ext = /mp4|m4a|aac/.test(file.type) ? "m4a" : /ogg/.test(file.type) ? "ogg" : /wav/.test(file.type) ? "wav" : "webm";
  const text = await stt(lang, file, `clip.${ext}`);
  if (text === null) return bad("Transcription unavailable", 503);
  return json({ text });
}
