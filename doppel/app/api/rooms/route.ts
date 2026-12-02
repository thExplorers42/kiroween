import type { CreateRoomResponse } from "@/lib/types";
import { DB_DOWN, bad, error, handle, json, readJson } from "@/lib/server/http";
import { limitRoomCreate } from "@/lib/server/limit";
import { createRoom } from "@/lib/server/rooms";
import { isObj, sanitizeBrief } from "@/lib/server/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const body = await readJson(req, 96_000);
  if (!isObj(body)) bad("body_invalid");
  const twin = sanitizeBrief(body.twin);
  if (!(await limitRoomCreate(req)).ok) return error(429, "rate_limited");
  return json<CreateRoomResponse>(await createRoom(twin), 201);
}, DB_DOWN);
