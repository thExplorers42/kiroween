import type { DraftResponse } from "@/lib/types";
import { generateDrafts, HEDGE_RE, modelConfigured } from "@/lib/server/ai";
import { bad, handle, json, readJson } from "@/lib/server/http";
import { limitModel } from "@/lib/server/limit";
import { isObj, LIMITS, sanitizeBrief, str } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const body = await readJson(req, 96_000);
  if (!isObj(body)) bad("body_invalid");
  const twin = sanitizeBrief(body.twin);
  const incoming = str(body.incoming, "incoming", LIMITS.incoming, { required: true });
  const steer = str(body.steer, "steer", LIMITS.steer) || undefined;
  if (body.count !== undefined && body.count !== 1 && body.count !== 3) bad("count_invalid");
  const count = body.count === 1 ? 1 : 3;
  let lengthHint: string | undefined;
  if (body.lengthHint !== undefined && body.lengthHint !== null) {
    const n = body.lengthHint;
    if (typeof n !== "number" || !Number.isFinite(n) || n < 1 || n > 200) bad("lengthHint_invalid");
    const w = Math.round(n);
    lengthHint = `about ${w} word${w === 1 ? "" : "s"}`;
  }
  if (body.kind !== undefined && body.kind !== "reply" && body.kind !== "answer") bad("kind_invalid");
  const kind = body.kind === "answer" ? "answer" : "reply";
  const offline = !modelConfigured() || !(await limitModel(req, 1)).ok;
  let out = await generateDrafts(twin, incoming, { count, steer, lengthHint, offline, kind });
  // A hedge gives the twin away in the game. One retry with a firmer steer.
  if (kind === "answer" && out.mode === "model" && out.drafts.every((d) => HEDGE_RE.test(d.text))) {
    out = await generateDrafts(twin, incoming, { count, lengthHint, kind, steer: "commit to one specific, concrete answer; no hedging" });
  }
  return json<DraftResponse>(out);
});
