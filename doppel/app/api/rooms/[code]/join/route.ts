import type { RoomPublic } from "@/lib/types";
import { DB_DOWN, bad, handle, json, readJson } from "@/lib/server/http";
import { joinRoom } from "@/lib/server/rooms";
import { isObj, str } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const { code } = await ctx.params;
  const body = await readJson(req, 2_000);
  if (!isObj(body)) bad("body_invalid");
  const name = str(body.name, "name", 40, { required: true });
  return json<RoomPublic>(await joinRoom(code, name));
}, DB_DOWN);
