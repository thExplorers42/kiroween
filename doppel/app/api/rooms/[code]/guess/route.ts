import type { RoomPublic } from "@/lib/types";
import { DB_DOWN, bad, handle, json, readJson } from "@/lib/server/http";
import { guessRound } from "@/lib/server/rooms";
import { isObj } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { code } = await ctx.params;
  const body = await readJson(req, 1_000);
  if (!isObj(body)) bad("body_invalid");
  const n = body.n;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) bad("n_invalid");
  if (body.guess !== 0 && body.guess !== 1) bad("guess_invalid");
  return json<RoomPublic>(await guessRound(code, n, body.guess, body.askerToken));
}, DB_DOWN);
