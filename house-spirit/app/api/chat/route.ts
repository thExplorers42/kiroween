import { chat } from "@/lib/ai";
import { answerHealth } from "@/lib/health";
import { confirmDoses } from "@/lib/doses";
import { checkMessage } from "@/lib/guard";
import { bad, json, loadHouse, str } from "@/lib/http";
import { baseUrlFrom, houseNow, houseState } from "@/lib/house";
import { saysHelp, t } from "@/lib/i18n";
import { findPerson, findPlace, parseIntent } from "@/lib/intent";
import { doseLine } from "@/lib/lines";
import { notifyKnockAnswered } from "@/lib/push";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { pendingKnock } from "@/lib/status";
import { store } from "@/lib/store";
import { localParts } from "@/lib/time";
import { TRICK_KIND_LABEL } from "@/lib/guard";
import { LANGS, type Lang, type Person, type Place } from "@/lib/types";

export type ChatTarget = { person: Person } | { place: Place } | { query: string } | null;

export interface ChatResponse {
  reply: string;
  /** What her phone should do next. call / music / directions always ask her "Yes / No" first. */
  action: "dose_taken" | "help" | "play_messages" | "call" | "music" | "directions" | "trick" | "fine" | null;
  target: ChatTarget;
  /** For a trick: the kind, so the phone can show the unmasking card. */
  trick: { kind: string | null } | null;
  confirmed: string[];
  source: "rules" | "ai" | "offline";
  /** A public source for a health answer. Null on every other turn. */
  citation: { name: string; url: string } | null;
}

/**
 * One turn with the house spirit. Her words are used to answer and then dropped: only a "chat" event with a length
 * is stored. lib/intent.ts answers first (safety, doses, calls, music, directions); the model only gets the rest.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = str(body?.text, 600);
  // A call for help is never rate limited away: it gets its own, much larger allowance.
  const urgent = saysHelp(text);
  if (!rateLimit(urgent ? `help:${clientIp(req)}` : `chat:${clientIp(req)}`, urgent ? 120 : 20, 60_000)) {
    return bad("The spirit needs a moment. Try again shortly.", 429);
  }
  const house = await loadHouse(str(body?.code, 12));
  if (!house) return bad("No household with that code", 404);
  const lang: Lang = LANGS.includes(body?.lang) ? body.lang : house.lang;
  if (!text) return bad("Say something to the spirit");
  const history = Array.isArray(body?.history)
    ? body.history
        .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string")
        .slice(-6)
    : [];

  const d = t(lang);
  const baseUrl = baseUrlFrom(req);
  const now = houseNow(house);
  const s = store();
  await s.addEvent(house.id, "chat", { seconds: Math.min(120, 4 + Math.round(text.length / 12)), turns: 1 }, now);

  const state = await houseState(house, { evaluate: false, baseUrl });
  const memory = house.memory;
  const due = state.status.slots.filter((sl) => sl.state === "due" || sl.state === "missed");
  const next = state.status.slots.find((sl) => sl.state === "upcoming");
  const out: ChatResponse = { reply: "", action: null, target: null, trick: null, confirmed: [], source: "rules", citation: null };

  const intent = parseIntent(lang, text, memory);
  const health = answerHealth(lang, text);
  if (health?.kind === "red_flag") {
    await s.addEvent(house.id, "help", { via: "health", flag: health.flag }, now);
    await houseState(house, { evaluate: true, baseUrl });
    return json({ ...out, reply: health.reply, action: "help", citation: health.citation });
  }
  switch (intent.type) {
    case "help": {
      await s.addEvent(house.id, "help", { via: "voice" }, now);
      await houseState(house, { evaluate: true, baseUrl });
      return json({ ...out, reply: d.sayHelp, action: "help" });
    }
    case "trick": {
      const r = checkMessage(text);
      const kind = r.kind ?? "other";
      await s.addEvent(house.id, "trick", { verdict: "trick", kind, via: "voice", label: TRICK_KIND_LABEL[kind], source: "rules" }, now);
      await houseState(house, { evaluate: true, baseUrl });
      return json({ ...out, reply: `${d.sayTrick(d.reason[kind])} ${d.sayFamilyTold(house.familyName)}`, action: "trick", trick: { kind } });
    }
    case "dose_question":
      return json({
        ...out,
        reply: d.sayDoseSafe,
        citation: { name: "NHS, medicines", url: "https://www.nhs.uk/medicines/" },
      });
    case "took_it": {
      const c = await confirmDoses(house, "voice");
      return json({ ...out, reply: doseLine(lang, c), action: "dose_taken", confirmed: c.confirmed.map((x) => x.medName) });
    }
    case "fine": {
      const events = await s.listEvents(house.id, new Date(now.getTime() - 36 * 3600_000));
      const k = pendingKnock(events, now);
      if (k) {
        await s.addEvent(house.id, "knock_answered", { knockId: k.id, via: "voice" }, now);
        await notifyKnockAnswered(house, k, now, baseUrl).catch(() => 0);
        return json({ ...out, reply: d.sayKnockThanks, action: "fine" });
      }
      break;
    }
    case "call":
      if (!intent.person) return json({ ...out, reply: d.sayNoPerson });
      if (!intent.person.phone) return json({ ...out, reply: d.noNumber(intent.person.name) });
      return json({ ...out, reply: d.confirmCall(intent.person.name), action: "call", target: { person: intent.person } });
    case "music":
      return json({ ...out, reply: d.confirmMusic(intent.query), action: "music", target: { query: intent.query } });
    case "directions":
      if (!intent.place) return json({ ...out, reply: d.sayNoPlace });
      return json({ ...out, reply: d.confirmWay(intent.place.name), action: "directions", target: { place: intent.place } });
    case "next_dose":
      if (due.length) return json({ ...out, reply: d.sayRemind(house.elderName, due.map((x) => x.medName).join(", ")) });
      return json({ ...out, reply: next ? d.sayNothingDue(next.medName, next.slot) : d.sayNothingDueAll });
    case "treats":
      return json({ ...out, action: "play_messages" });
    case "who":
      return json({ ...out, reply: d.sayWhoAmI });
  }

  if (health) return json({ ...out, reply: health.reply, citation: health.citation });

  // Everything else: the model, with what the family told the spirit, or a fixed line with no model.
  const lp = localParts(now, house.tz);
  const result = await chat(lang, text, {
    elderName: house.elderName,
    familyName: house.familyName,
    localTime: `${String(lp.hh).padStart(2, "0")}:${String(lp.mm).padStart(2, "0")}`,
    todayMeds: state.status.slots.map((sl) => `${sl.medName}${sl.doseLabel ? ` ${sl.doseLabel}` : ""} at ${sl.slot} (${sl.state === "taken" ? "taken" : sl.state === "upcoming" ? "later" : "not yet taken"})`),
    dueMeds: due.map((sl) => sl.medName),
    nextMed: next ? `${next.medName} at ${next.slot}` : null,
    unplayedMessages: state.unplayed,
    people: memory.people,
    places: memory.places,
    notes: [...memory.notes, ...(memory.routines ?? []).map((r) => `Routine: ${r.name}${r.when ? ` (${r.when})` : ""}`)],
    history,
  });
  out.source = result.source;
  out.reply = result.reply;
  switch (result.action) {
    case "dose_taken": {
      const c = await confirmDoses(house, "voice");
      return json({ ...out, reply: doseLine(lang, c), action: "dose_taken", confirmed: c.confirmed.map((x) => x.medName) });
    }
    case "help":
      await s.addEvent(house.id, "help", { via: "voice" }, now);
      await houseState(house, { evaluate: true, baseUrl });
      return json({ ...out, reply: out.reply || d.sayHelp, action: "help" });
    case "call": {
      const p = findPerson(result.target ?? "", memory.people) ?? findPerson(text, memory.people);
      if (p?.phone) return json({ ...out, reply: d.confirmCall(p.name), action: "call", target: { person: p } });
      return json({ ...out, reply: p ? d.noNumber(p.name) : d.sayNoPerson });
    }
    case "music":
      if (result.target) return json({ ...out, reply: d.confirmMusic(result.target), action: "music", target: { query: result.target } });
      break;
    case "directions": {
      const pl = findPlace(result.target ?? "", memory.places) ?? findPlace(text, memory.places);
      return json(pl ? { ...out, reply: d.confirmWay(pl.name), action: "directions", target: { place: pl } } : { ...out, reply: d.sayNoPlace });
    }
    case "play_messages":
      return json({ ...out, action: "play_messages" });
  }
  return json(out);
}
