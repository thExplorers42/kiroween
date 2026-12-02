import { createDemoHousehold } from "@/lib/demo";
import { bad, json, str } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export async function POST(req: Request) {
  if (!rateLimit(`demo:${clientIp(req)}`, 20, 3600_000)) return bad("Too many demo households. Try again in a while.", 429);
  const body = await req.json().catch(() => ({}));
  const code = await createDemoHousehold(str(body?.tz, 64, "UTC"), str(body?.lang, 4, "en"));
  return json({ code }, 201);
}
