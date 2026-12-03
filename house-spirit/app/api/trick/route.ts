import { aiTrickCheck } from "@/lib/ai";
import { checkMessage, TRICK_KIND_LABEL, type TrickResult } from "@/lib/guard";
import { bad, json, loadHouse, str } from "@/lib/http";
import { baseUrlFrom, houseNow, houseState } from "@/lib/house";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";

const RANK = { safe: 0, careful: 1, trick: 2 } as const;

/**
 * "Is this a trick?" A message she pasted, shared or read aloud is checked by the fixed rules in lib/guard.ts and,
 * when a model is configured, by a second opinion that can only make the verdict stricter, never softer.
 * The text is used for this request and dropped: only { verdict, kind, via, label } is stored.
 */
export async function POST(req: Request) {
  if (!rateLimit(`trick:${clientIp(req)}`, 30, 60_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  const house = await loadHouse(str(body?.code, 12));
  if (!house) return bad("No household with that code", 404);
  const text = str(body?.text, 2000);
  if (!text) return bad("Paste or type the message first");
  const via = ["paste", "share", "voice", "type"].includes(body?.via) ? body.via : "type";

  let result: TrickResult = checkMessage(text);
  let source: "rules" | "ai" = "rules";
  if (result.verdict !== "trick") {
    const second = await aiTrickCheck(text);
    if (second && RANK[second.verdict] > RANK[result.verdict]) {
      result = { verdict: second.verdict, kind: second.kind ?? result.kind ?? "other", signals: result.signals };
      source = "ai";
    }
  }
  const label = result.verdict === "trick" ? TRICK_KIND_LABEL[result.kind ?? "other"] : "";
  await store().addEvent(house.id, "trick", { verdict: result.verdict, kind: result.kind, via, label, source }, houseNow(house));
  // Raises (and pushes) the family's "trick turned away" alert straight away.
  await houseState(house, { evaluate: result.verdict === "trick", baseUrl: baseUrlFrom(req) });
  return json({ verdict: result.verdict, kind: result.kind, signals: result.signals, source });
}
