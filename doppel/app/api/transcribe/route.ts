import type { TranscribeResponse } from "@/lib/types";
import { modelConfigured, transcribe } from "@/lib/server/ai";
import { bad, error, handle, HttpError, json } from "@/lib/server/http";
import { limitModel } from "@/lib/server/limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const maxDuration = 60;

const MAX_BYTES = 8 * 1024 * 1024;
const EXT: Record<string, string> = {
  "audio/webm": "webm",
  "video/webm": "webm",
  "audio/mp4": "mp4",
  "audio/m4a": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "m4a",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
};

export const POST = handle(async (req: Request) => {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_BYTES + 64_000) throw new HttpError(413, "too_large");
  if (!(req.headers.get("content-type") || "").startsWith("multipart/form-data")) bad("multipart_required");
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    bad("multipart_invalid");
  }
  const file = form.get("file");
  if (!file || typeof file === "string") bad("file_required");
  if (file.size === 0) bad("file_empty");
  if (file.size > MAX_BYTES) throw new HttpError(413, "too_large");
  const mime = (file.type || "").split(";")[0].trim().toLowerCase();
  const ext = EXT[mime];
  if (!ext) throw new HttpError(415, "unsupported_audio");

  if (!modelConfigured()) return error(503, "offline");
  if (!(await limitModel(req, 3)).ok) return error(429, "rate_limited");
  try {
    const out = await transcribe(file, `audio.${ext}`);
    return json<TranscribeResponse>({ ...out, mode: "model" });
  } catch (e) {
    console.warn("[doppel] transcribe failed:", e instanceof Error ? e.message : "unknown");
    return error(503, "offline");
  }
});
