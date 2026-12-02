import type { VoiceResponse } from "@/lib/types";
import { generateVoiceNotes, modelConfigured } from "@/lib/server/ai";
import { bad, handle, json, readJson } from "@/lib/server/http";
import { limitModel } from "@/lib/server/limit";
import { isObj, LIMITS, sanitizeBrief } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SAMPLES = 40;

export const POST = handle(async (req: Request) => {
  const body = await readJson(req, 96_000);
  if (!isObj(body)) bad("body_invalid");
  const twin = sanitizeBrief(body.twin);
  if (body.samples !== undefined && !Array.isArray(body.samples)) bad("samples_invalid");
  const raw = (body.samples as unknown[] | undefined) ?? [];
  if (raw.length > MAX_SAMPLES) bad("samples_too_many");
  const samples = raw.map((s) => {
    if (typeof s !== "string") bad("samples_invalid");
    if (s.length > LIMITS.exampleChars) bad("sample_too_long");
    return s.trim();
  }).filter(Boolean);
  if (!samples.length) for (const e of twin.examples) samples.push(e.text);
  const offline = !modelConfigured() || !samples.length || !(await limitModel(req, 1)).ok;
  return json<VoiceResponse>(await generateVoiceNotes(twin, samples, { offline }));
});
