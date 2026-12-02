import { chat } from "@/lib/ai";
import { confirmDoses } from "@/lib/doses";
import { bad, json, loadHouse, str } from "@/lib/http";
import { baseUrlFrom, houseNow, houseState } from "@/lib/house";
import { saysHelp, t } from "@/lib/i18n";
import { dispatchAlerts } from "@/lib/push";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";
import { localParts } from "@/lib/time";
import { LANGS, type Lang } from "@/lib/types";
import { doseLine } from "@/lib/lines";

/**
 * One turn of conversation with the spirit. The words are used to answer and then dropped:
 * only a "chat" event with a duration is stored.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  // A call for help is never rate limited away: it gets its own, much larger allowance.
  const urgent = saysHelp(str(body?.text, 600));
  if (!rateLimit(urgent ? `help:${clientIp(req)}` : `chat:${clientIp(req)}`, urgent ? 120 : 20, 60_000)) {
    return bad("The spirit needs a moment. Try again shortly.", 429);
  }
  const house = await loadHouse(str(body?.code, 12));
  if (!house) return bad("No household with that code", 404);
  const lang: Lang = LANGS.includes(body?.lang) ? body.lang : house.lang;
  const text = str(body?.text, 600);
  if (!text) return bad("Say something to the spirit");
  const history = Array.isArray(body?.history)
    ? body.history
        .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string")
        .slice(-6)
    : [];

  const state = await houseState(house, { evaluate: false, baseUrl: "" });
  const now = houseNow(house);
  const lp = localParts(now, house.tz);
  const due = state.status.slots.filter((s) => s.state === "due" || s.state === "missed");
  const next = state.status.slots.find((s) => s.state === "upcoming");

  const result = await chat(lang, text, {
    elderName: house.elderName,
    familyName: house.familyName,
    localTime: `${String(lp.hh).padStart(2, "0")}:${String(lp.mm).padStart(2, "0")}`,
    dueMeds: due.map((s) => s.medName),
    nextMed: next ? `${next.medName} at ${next.slot}` : null,
    unplayedMessages: state.unplayed,
    history,
  });

  await store().addEvent(house.id, "chat", { seconds: Math.min(120, 4 + Math.round(text.length / 12)), turns: 1, source: result.source }, now);

  let reply = result.reply;
  let confirmed: string[] = [];
  if (result.action === "dose_taken") {
    const c = await confirmDoses(house, "voice");
    confirmed = c.confirmed.map((s) => s.medName);
    // The ack comes from the fixed lines so it always matches what was actually recorded.
    reply = doseLine(lang, c);
  }
  if (result.action === "help") {
    await store().addEvent(house.id, "help", { via: "voice" }, now);
    reply = reply || t(lang).helpOnTheWay;
    const fresh = await houseState(house, { evaluate: false, baseUrl: "" });
    await dispatchAlerts(house, fresh.status.alerts.filter((a) => a.reason === "help"), baseUrlFrom(req)).catch(() => 0);
  }
  return json({ reply, action: result.action, source: result.source, confirmed });
}
