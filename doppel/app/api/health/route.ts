import { modelConfigured } from "@/lib/server/ai";
import { dbHealthy } from "@/lib/server/db";
import { json } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return json({ model: modelConfigured(), db: await dbHealthy() });
}
