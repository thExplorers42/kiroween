import type { RoomPublic } from "@/lib/types";
import { DB_DOWN, bad, handle, json, readJson } from "@/lib/server/http";
import { deleteRoom, getRoom } from "@/lib/server/rooms";
import { isObj } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { code } = await ctx.params;
  return json<RoomPublic>(await getRoom(code));
}, DB_DOWN);

export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  const { code } = await ctx.params;
  const body = await readJson(req, 2_000);
  if (!isObj(body)) bad("body_invalid");
  await deleteRoom(code, body.hostToken);
  return json({ ok: true });
}, DB_DOWN);
