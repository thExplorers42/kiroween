import { confirmDoses } from "@/lib/doses";
import { bad, int, json, loadHouse } from "@/lib/http";
import { baseUrlFrom, forDevice, houseNow, houseState, isFamilyCode } from "@/lib/house";
import { notifyKnockAnswered } from "@/lib/push";
import { pendingKnock } from "@/lib/status";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";

type Ctx = { params: Promise<{ code: string }> };

/**
 * Events from her phone. Only markers are accepted: never audio, never her words, never the text of a message.
 */
export async function POST(req: Request, { params }: Ctx) {
  const house = await loadHouse((await params).code);
  if (!house) return bad("No household with that code", 404);
  if (!rateLimit(`ev:${clientIp(req)}`, 180, 60_000)) return bad("Slow down", 429);
  const body = await req.json().catch(() => null);
  const kind = body?.kind;
  const now = houseNow(house);
  const s = store();
  let confirm = null;
  let answered = false;
  switch (kind) {
    case "voice":
      await s.addEvent(house.id, "voice", { seconds: int(body.seconds, 0, 60, 0), simulated: body.simulated === true }, now);
      break;
    case "heartbeat":
    case "wake":
      await s.addEvent(house.id, kind, {}, now);
      break;
    case "chat":
      await s.addEvent(house.id, "chat", { seconds: int(body.seconds, 0, 600, 10), turns: 1 }, now);
      break;
    case "help":
      await s.addEvent(house.id, "help", { via: body.via === "voice" ? "voice" : "button" }, now);
      break;
    case "dose_taken":
      confirm = await confirmDoses(house, body.via === "voice" ? "voice" : "button");
      break;
    case "knock_answered": {
      const events = await s.listEvents(house.id, new Date(now.getTime() - 36 * 3600_000));
      const k = pendingKnock(events, now);
      if (k) {
        await s.addEvent(house.id, "knock_answered", { knockId: k.id, via: body.via === "voice" ? "voice" : "button" }, now);
        await notifyKnockAnswered(house, k, now, baseUrlFrom(req)).catch(() => 0);
        answered = true;
      }
      break;
    }
    case "opened": {
      const what = ["call", "music", "directions"].includes(body.what) ? body.what : null;
      if (!what) return bad("Unknown thing to open");
      // The label is a name from the family's own list (a person or a place) or a music search; it is kept short.
      await s.addEvent(house.id, "opened", { what, label: typeof body.label === "string" ? body.label.slice(0, 60) : "" }, now);
      break;
    }
    case "snooze": {
      const medId = int(body.medId, 0, 1e9, -1);
      const slot = typeof body.slot === "string" && /^\d{2}:\d{2}$/.test(body.slot) ? body.slot : null;
      if (medId < 0 || !slot) return bad("Which dose?");
      const { localParts } = await import("@/lib/time");
      await s.addEvent(house.id, "snooze", { medId, slot, date: localParts(now, house.tz).dateKey }, now);
      break;
    }
    case "reminders": {
      const st = ["on", "off", "denied", "unsupported"].includes(body.state) ? body.state : null;
      if (!st) return bad("Unknown reminder state");
      await s.addEvent(house.id, "reminders", { state: st }, now);
      break;
    }
    case "task_done": {
      const taskId = int(body.taskId, 0, 1e12, -1);
      if (taskId < 0) return bad("Which request?");
      await s.addEvent(house.id, "task_done", { taskId, how: typeof body.how === "string" ? body.how.slice(0, 20) : "" }, now);
      break;
    }
    default:
      return bad("Unknown event kind");
  }
  const state = await houseState(house, { evaluate: true, baseUrl: baseUrlFrom(req) });
  const code = (await params).code;
  return json({ ok: true, confirm, answered, state: isFamilyCode(house, code) ? state : forDevice(state) });
}
