import type { RoomPublic } from "@/lib/types";
import { modelConfigured } from "@/lib/server/ai";
import { DB_DOWN, bad, handle, json, readJson } from "@/lib/server/http";
import { limitModel } from "@/lib/server/limit";
import { answerRound } from "@/lib/server/rooms";
import { isObj, str } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { code } = await ctx.params;
  const body = await readJson(req, 4_000);
  if (!isObj(body)) bad("body_invalid");
  if (typeof body.hostToken !== "string") bad("hostToken_required");
  const n = body.n;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) bad("n_invalid");
  const text = str(body.text, "text", 500, { required: true });
  const offline = !modelConfigured() || !(await limitModel(req, 1)).ok;
  return json<RoomPublic>(await answerRound(code, body.hostToken, n, text, { offline }));
}, DB_DOWN);
