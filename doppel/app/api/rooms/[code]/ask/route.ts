import type { RoomPublic } from "@/lib/types";
import { DB_DOWN, bad, handle, json, readJson } from "@/lib/server/http";
import { askRound } from "@/lib/server/rooms";
import { isObj, str } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { code } = await ctx.params;
  const body = await readJson(req, 4_000);
  if (!isObj(body)) bad("body_invalid");
  const asker = str(body.asker, "asker", 40, { required: true });
  const question = str(body.question, "question", 280, { required: true });
  return json<RoomPublic>(await askRound(code, asker, question, body.askerToken), 201);
}, DB_DOWN);
