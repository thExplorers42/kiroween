import type { EmbedResponse } from "@/lib/types";
import { embed, modelConfigured } from "@/lib/server/ai";
import { bad, handle, json, readJson } from "@/lib/server/http";
import { limitModel } from "@/lib/server/limit";
import { isObj } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const body = await readJson(req, 128_000);
  if (!isObj(body) || !Array.isArray(body.inputs)) bad("inputs_invalid");
  const raw = body.inputs as unknown[];
  if (raw.length < 1 || raw.length > 96) bad("inputs_count");
  const inputs = raw.map((s) => {
    if (typeof s !== "string") bad("inputs_invalid");
    if (s.length > 600) bad("input_too_long");
    return s.trim() || ".";
  });
  const offline: EmbedResponse = { vectors: [], mode: "offline" };
  if (!modelConfigured()) return json(offline);
  const lim = await limitModel(req, 1);
  if (!lim.ok) return json(offline);
  try {
    return json<EmbedResponse>({ vectors: await embed(inputs), mode: "model" });
  } catch (e) {
    console.warn("[doppel] embed failed:", e instanceof Error ? e.message : "unknown");
    return json(offline);
  }
});
