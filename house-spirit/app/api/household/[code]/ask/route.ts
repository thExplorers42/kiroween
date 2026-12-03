import { answerQuestion } from "@/lib/brief";
import { bad, json, loadFamilyHouse, str } from "@/lib/http";
import { houseState } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";

type Ctx = { params: Promise<{ code: string }> };

/** "Did Amma take her tablets today?" Answered from the day's log, with what was looked at. Family code only. */
export async function POST(req: Request, { params }: Ctx) {
  const house = await loadFamilyHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`ask:${clientIp(req)}`, 30, 60_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  const q = str(body?.question, 300);
  if (!q) return bad("Ask a question first");
  const state = await houseState(house, { evaluate: false, baseUrl: "" });
  return json(answerQuestion(q, house, state.status, state.meds.map((m) => m.name)));
}
